-- Os estados visíveis na reposição acompanham os pedidos gerados pelo banco.
create function private.sync_material_purchase_status(p_material uuid, p_owner uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v_status text;
begin
 select case
   when bool_or(o.status in ('to_send','in_transit')) then 'compra planejada'
   when bool_or(o.status='awaiting_quote') then 'em cotação'
   else 'pendente'
 end into v_status
 from public.purchase_order_items i join public.purchase_orders o on o.id=i.order_id and o.owner_id=i.owner_id
 where i.material_id=p_material and i.owner_id=p_owner and o.status in ('to_send','in_transit','awaiting_quote');
 update public.materials set replenishment_status=coalesce(v_status,'pendente') where id=p_material and owner_id=p_owner;
end $$;
revoke all on function private.sync_material_purchase_status(uuid,uuid) from public,anon,authenticated;

create function private.purchase_item_status_trigger()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform private.sync_material_purchase_status(new.material_id,new.owner_id);
 return new;
end $$;
create trigger purchase_item_status after insert on public.purchase_order_items
for each row execute function private.purchase_item_status_trigger();

create function private.purchase_order_status_trigger()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_item record;
begin
 for v_item in select material_id from public.purchase_order_items where order_id=new.id and owner_id=new.owner_id loop
  perform private.sync_material_purchase_status(v_item.material_id,new.owner_id);
 end loop;
 return new;
end $$;
create trigger purchase_order_status after update of status on public.purchase_orders
for each row when(old.status is distinct from new.status) execute function private.purchase_order_status_trigger();
revoke all on function private.purchase_item_status_trigger() from public,anon,authenticated;
revoke all on function private.purchase_order_status_trigger() from public,anon,authenticated;
