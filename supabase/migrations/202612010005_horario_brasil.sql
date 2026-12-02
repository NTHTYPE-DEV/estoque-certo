-- Cálculo do dia local para o período de compras e previsão de entrega.
create or replace function private.process_due_purchase_batches() returns integer language plpgsql security definer set search_path='' as $$
declare b record; m record; v_order uuid; v_supplier uuid; v_price numeric; v_quantity numeric; v_incoming numeric; v_days integer; v_count integer:=0; v_created integer;
begin
 for b in select * from public.purchase_batches where status='scheduled' and scheduled_at<=now() order by scheduled_at for update skip locked loop
  v_created:=0;
  v_days:=case when b.cadence='weekly' then 7 else (
   pg_catalog.make_date(extract(year from (now() at time zone 'America/Sao_Paulo')::date+interval '1 month')::int,extract(month from (now() at time zone 'America/Sao_Paulo')::date+interval '1 month')::int,
    least(extract(day from (now() at time zone 'America/Sao_Paulo')::date)::int,extract(day from pg_catalog.date_trunc('month',(now() at time zone 'America/Sao_Paulo')::date+interval '2 months')-interval '1 day')::int))-(now() at time zone 'America/Sao_Paulo')::date) end;
  for m in select * from public.materials where owner_id=b.owner_id and minimum>0 order by id for update loop
   select coalesce(sum(i.quantity),0) into v_incoming from public.purchase_order_items i join public.purchase_orders o on o.id=i.order_id
    where i.owner_id=b.owner_id and i.material_id=m.id and o.status in ('to_send','awaiting_quote','in_transit');
   -- Só inclui produtos baixos no momento da execução; os pedidos abertos contam como a caminho.
   if m.quantity>=m.minimum or m.quantity+v_incoming>=m.minimum then continue; end if;
   select greatest(0,ceil(m.minimum + coalesce((select sum(x.quantity) from public.movements x
     where x.owner_id=b.owner_id and x.material_id=m.id and x.kind='saída' and x.created_at>=now()-interval '30 days'),0)/30*v_days-m.quantity-v_incoming)) into v_quantity;
   if v_quantity<=0 then continue; end if;
   select q.supplier_id,q.price/q.quantity into v_supplier,v_price from public.offers q
     where q.owner_id=b.owner_id and q.material_id=m.id and q.quoted_at between (now() at time zone 'America/Sao_Paulo')::date-30 and (now() at time zone 'America/Sao_Paulo')::date
     order by q.price/q.quantity,q.quoted_at desc limit 1;
   select id into v_order from public.purchase_orders where batch_id=b.id and supplier_id is not distinct from v_supplier;
   if v_order is null then
    insert into public.purchase_orders(owner_id,batch_id,supplier_id,status)
      values(b.owner_id,b.id,v_supplier,case when v_supplier is null then 'awaiting_quote' else 'to_send' end) returning id into v_order;
   end if;
   insert into public.purchase_order_items(owner_id,order_id,material_id,quantity,unit_price)
     values(b.owner_id,v_order,m.id,v_quantity,v_price);
   v_created:=v_created+1;
   v_order:=null;v_supplier:=null;v_price:=null;
  end loop;
  update public.purchase_batches set status=case when v_created>0 then 'generated' else 'no_items' end,processed_at=now() where id=b.id;
  v_count:=v_count+1;
 end loop;
 return v_count;
end $$;

create or replace function public.confirm_purchase_sent(p_order uuid) returns void language plpgsql security definer set search_path='' as $$
declare v_status text;v_eta date;v_candidate date;v_step integer:=0;
begin
 if auth.uid() is null then raise exception 'Faça login.'; end if;
 select status into v_status from public.purchase_orders where id=p_order and owner_id=auth.uid() for update;
 if v_status is distinct from 'to_send' then raise exception 'O pedido não está pronto para confirmar o envio.'; end if;
 v_candidate:=(now() at time zone 'America/Sao_Paulo')::date;
 while v_step<3 loop
  v_candidate:=v_candidate+1;
  if extract(isodow from v_candidate)<6 then v_step:=v_step+1; end if;
 end loop;
 v_eta:=v_candidate;
 update public.purchase_orders set status='in_transit',sent_at=now(),expected_at=v_eta where id=p_order;
end $$;

create or replace function private.initial_purchase_eta()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_day date:=(now() at time zone 'America/Sao_Paulo')::date; v_count integer:=0;
begin
 if new.status='to_send' and new.supplier_id is not null then
  while v_count<3 loop
   v_day:=v_day+1;
   if extract(isodow from v_day)<6 then v_count:=v_count+1; end if;
  end loop;
  new.expected_at:=v_day;
 end if;
 return new;
end $$;
