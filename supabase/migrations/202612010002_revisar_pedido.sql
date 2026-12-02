-- Pedidos sem cotação só são liberados quando todos os itens têm oferta recente do mesmo fornecedor.
create function public.assign_purchase_supplier(p_order uuid,p_supplier uuid) returns void language plpgsql security definer set search_path='' as $$
declare v_status text;v_missing integer;v_item record;v_price numeric;
begin
 if auth.uid() is null then raise exception 'Faça login.'; end if;
 select status into v_status from public.purchase_orders where id=p_order and owner_id=auth.uid() for update;
 if v_status is distinct from 'awaiting_quote' then raise exception 'O pedido não está aguardando cotação.'; end if;
 if not exists(select 1 from public.suppliers where id=p_supplier and owner_id=auth.uid()) then raise exception 'Distribuidor não encontrado.'; end if;
 for v_item in select id,material_id from public.purchase_order_items where order_id=p_order and owner_id=auth.uid() loop
  select price/quantity into v_price from public.offers where owner_id=auth.uid() and material_id=v_item.material_id
   and supplier_id=p_supplier and quoted_at between current_date-30 and current_date order by price/quantity limit 1;
  if v_price is null then raise exception 'Este distribuidor não tem cotação recente para todos os itens. Registre as cotações antes de continuar.'; end if;
  update public.purchase_order_items set unit_price=v_price where id=v_item.id;
 end loop;
 update public.purchase_orders set supplier_id=p_supplier,status='to_send' where id=p_order;
end $$;
revoke all on function public.assign_purchase_supplier(uuid,uuid) from public,anon;
grant execute on function public.assign_purchase_supplier(uuid,uuid) to authenticated;

create function public.cancel_purchase_order(p_order uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Faça login.'; end if;
 update public.purchase_orders set status='cancelled' where id=p_order and owner_id=auth.uid() and status in ('to_send','awaiting_quote');
 if not found then raise exception 'Apenas pedidos ainda não enviados podem ser cancelados por aqui.'; end if;
end $$;
revoke all on function public.cancel_purchase_order(uuid) from public,anon;
grant execute on function public.cancel_purchase_order(uuid) to authenticated;
