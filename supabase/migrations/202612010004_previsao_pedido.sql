-- A data inicial é uma estimativa a partir da geração; o envio recalcula a previsão.
create function private.initial_purchase_eta()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_day date:=current_date; v_count integer:=0;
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
create trigger purchase_eta_before_insert before insert on public.purchase_orders
for each row execute function private.initial_purchase_eta();
revoke all on function private.initial_purchase_eta() from public,anon,authenticated;
