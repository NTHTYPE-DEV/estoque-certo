-- Agendamento e pedidos internos. O cron processa mesmo sem navegador aberto.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.purchase_batches (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null default auth.uid() references auth.users(id),
 cadence text not null check(cadence in ('weekly','monthly')),
 created_at timestamptz not null default now(), scheduled_at timestamptz not null default (now()+interval '1 hour'),
 processed_at timestamptz, status text not null default 'scheduled' check(status in ('scheduled','generated','no_items','cancelled')),
 unique(id,owner_id)
);
create index purchase_batches_due on public.purchase_batches(scheduled_at) where status='scheduled';
create unique index purchase_batches_one_active on public.purchase_batches(owner_id) where status='scheduled';
create table public.purchase_orders (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id),
 batch_id uuid not null, supplier_id uuid,
 created_at timestamptz not null default now(), sent_at timestamptz, expected_at date, received_at timestamptz,
 status text not null check(status in ('to_send','awaiting_quote','in_transit','received','cancelled')),
 foreign key(batch_id,owner_id) references public.purchase_batches(id,owner_id),
 foreign key(supplier_id,owner_id) references public.suppliers(id,owner_id),
 unique(id,owner_id),unique(batch_id,supplier_id)
);
create index purchase_orders_owner_created on public.purchase_orders(owner_id,created_at desc);
create table public.purchase_order_items (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id),
 order_id uuid not null, material_id uuid not null, quantity numeric(16,3) not null check(quantity>0),
 unit_price numeric(16,4), created_at timestamptz not null default now(),
 foreign key(order_id,owner_id) references public.purchase_orders(id,owner_id),
 foreign key(material_id,owner_id) references public.materials(id,owner_id),
 unique(order_id,material_id)
);
create index purchase_order_items_material on public.purchase_order_items(owner_id,material_id);

alter table public.purchase_batches enable row level security;
alter table public.purchase_orders enable row level security;
alter table public.purchase_order_items enable row level security;
create policy purchase_batches_read on public.purchase_batches for select to authenticated using(owner_id=(select auth.uid()));
create policy purchase_orders_read on public.purchase_orders for select to authenticated using(owner_id=(select auth.uid()));
create policy purchase_order_items_read on public.purchase_order_items for select to authenticated using(owner_id=(select auth.uid()));
revoke all on public.purchase_batches,public.purchase_orders,public.purchase_order_items from public,anon,authenticated;
grant select on public.purchase_batches,public.purchase_orders,public.purchase_order_items to authenticated;

create function public.schedule_purchase(p_cadence text) returns uuid language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_id uuid;
begin
 if v_user is null then raise exception 'Faça login para agendar.'; end if;
 if p_cadence not in ('weekly','monthly') or p_cadence is null then raise exception 'Ciclo inválido.'; end if;
 if exists(select 1 from public.purchase_batches where owner_id=v_user and status='scheduled') then raise exception 'Já existe uma compra agendada. Aguarde ou cancele a anterior.'; end if;
 insert into public.purchase_batches(owner_id,cadence) values(v_user,p_cadence) returning id into v_id;
 return v_id;
end $$;
revoke all on function public.schedule_purchase(text) from public,anon;
grant execute on function public.schedule_purchase(text) to authenticated;

create function public.cancel_purchase(p_batch uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Faça login.'; end if;
 update public.purchase_batches set status='cancelled' where id=p_batch and owner_id=auth.uid() and status='scheduled';
 if not found then raise exception 'Agendamento não encontrado ou já processado.'; end if;
end $$;
revoke all on function public.cancel_purchase(uuid) from public,anon;
grant execute on function public.cancel_purchase(uuid) to authenticated;

-- Executada exclusivamente pelo pg_cron. Bloqueia o lote e os materiais para evitar duplicação.
create function private.process_due_purchase_batches() returns integer language plpgsql security definer set search_path='' as $$
declare b record; m record; v_order uuid; v_supplier uuid; v_price numeric; v_quantity numeric; v_incoming numeric; v_days integer; v_count integer:=0; v_created integer;
begin
 for b in select * from public.purchase_batches where status='scheduled' and scheduled_at<=now() order by scheduled_at for update skip locked loop
  v_created:=0;
  v_days:=case when b.cadence='weekly' then 7 else (
   pg_catalog.make_date(extract(year from current_date+interval '1 month')::int,extract(month from current_date+interval '1 month')::int,
    least(extract(day from current_date)::int,extract(day from pg_catalog.date_trunc('month',current_date+interval '2 months')-interval '1 day')::int))-current_date) end;
  for m in select * from public.materials where owner_id=b.owner_id and minimum>0 order by id for update loop
   select coalesce(sum(i.quantity),0) into v_incoming from public.purchase_order_items i join public.purchase_orders o on o.id=i.order_id
    where i.owner_id=b.owner_id and i.material_id=m.id and o.status in ('to_send','awaiting_quote','in_transit');
   -- Só inclui produtos baixos no momento da execução; os pedidos abertos contam como a caminho.
   if m.quantity>=m.minimum or m.quantity+v_incoming>=m.minimum then continue; end if;
   select greatest(0,ceil(m.minimum + coalesce((select sum(x.quantity) from public.movements x
     where x.owner_id=b.owner_id and x.material_id=m.id and x.kind='saída' and x.created_at>=now()-interval '30 days'),0)/30*v_days-m.quantity-v_incoming)) into v_quantity;
   if v_quantity<=0 then continue; end if;
   select q.supplier_id,q.price/q.quantity into v_supplier,v_price from public.offers q
     where q.owner_id=b.owner_id and q.material_id=m.id and q.quoted_at between current_date-30 and current_date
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
revoke all on function private.process_due_purchase_batches() from public,anon,authenticated;

create function public.confirm_purchase_sent(p_order uuid) returns void language plpgsql security definer set search_path='' as $$
declare v_status text;v_eta date;v_candidate date;v_step integer:=0;
begin
 if auth.uid() is null then raise exception 'Faça login.'; end if;
 select status into v_status from public.purchase_orders where id=p_order and owner_id=auth.uid() for update;
 if v_status is distinct from 'to_send' then raise exception 'O pedido não está pronto para confirmar o envio.'; end if;
 v_candidate:=current_date;
 while v_step<3 loop
  v_candidate:=v_candidate+1;
  if extract(isodow from v_candidate)<6 then v_step:=v_step+1; end if;
 end loop;
 v_eta:=v_candidate;
 update public.purchase_orders set status='in_transit',sent_at=now(),expected_at=v_eta where id=p_order;
end $$;
revoke all on function public.confirm_purchase_sent(uuid) from public,anon;
grant execute on function public.confirm_purchase_sent(uuid) to authenticated;

create function public.receive_purchase(p_order uuid) returns void language plpgsql security definer set search_path='' as $$
declare v_status text;v_item record;
begin
 if auth.uid() is null then raise exception 'Faça login.'; end if;
 select status into v_status from public.purchase_orders where id=p_order and owner_id=auth.uid() for update;
 if v_status is distinct from 'in_transit' then raise exception 'Confirme o envio antes de receber o pedido.'; end if;
 for v_item in select material_id,quantity from public.purchase_order_items where order_id=p_order and owner_id=auth.uid() order by material_id loop
  perform public.registrar_movimentacao(v_item.material_id,'entrada',v_item.quantity,'Recebimento de pedido','Pedido '||p_order::text);
 end loop;
 update public.purchase_orders set status='received',received_at=now() where id=p_order;
end $$;
revoke all on function public.receive_purchase(uuid) from public,anon;
grant execute on function public.receive_purchase(uuid) to authenticated;

create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('estoque-certo-processar-pedidos','* * * * *','select private.process_due_purchase_batches()');
