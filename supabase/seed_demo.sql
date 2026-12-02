-- Produtos e distribuidoras ilustrativos para a conta de apresentação. Execute apenas se precisar recriar o cadastro.
-- Não execute novamente em produção sem revisar: saldos são valores iniciais de exemplo.
do $$
declare v_owner uuid; v_id uuid; v_item record;
begin
 select id into v_owner from auth.users where email='henriqueairton35@gmail.com' and email_confirmed_at is not null;
 if v_owner is null then raise exception 'Conta confirmada não encontrada'; end if;
 for v_item in select * from (values
  ('EC-001','Arroz tipo 1 · 5 kg','Mercearia','pacote',25,32,'Mercearia · Prateleira A1'),
  ('EC-002','Feijão carioca · 1 kg','Mercearia','pacote',24,18,'Mercearia · Prateleira A2'),
  ('EC-003','Macarrão espaguete · 500 g','Mercearia','pacote',20,28,'Mercearia · Prateleira A3'),
  ('EC-004','Leite integral UHT · 1 L','Mercearia','unidade',18,5,'Mercearia · Prateleira A18'),
  ('EC-005','Açúcar refinado · 1 kg','Mercearia','pacote',18,14,'Mercearia · Prateleira A4'),
  ('EC-006','Café moído · 500 g','Mercearia','pacote',12,9,'Mercearia · Prateleira A5'),
  ('EC-007','Farinha de trigo · 1 kg','Mercearia','pacote',15,20,'Mercearia · Prateleira A6'),
  ('EC-008','Sal refinado · 1 kg','Mercearia','pacote',12,40,'Mercearia · Prateleira A7'),
  ('EC-009','Molho de tomate · 300 g','Mercearia','unidade',18,11,'Mercearia · Prateleira A8'),
  ('EC-010','Óleo de soja · 900 ml','Mercearia','garrafa',20,7,'Mercearia · Prateleira A9'),
  ('EC-011','Biscoito água e sal · 350 g','Mercearia','pacote',12,15,'Mercearia · Prateleira A10'),
  ('EC-012','Leite condensado · 395 g','Mercearia','lata',10,8,'Mercearia · Prateleira A11'),
  ('EC-013','Suco integral · 1 L','Bebidas','unidade',12,13,'Bebidas · Prateleira B1'),
  ('EC-014','Papel higiênico · 12 rolos','Higiene','pacote',10,4,'Higiene · Prateleira C1'),
  ('EC-015','Refrigerante · 2 L','Bebidas','garrafa',12,16,'Bebidas · Prateleira B2'),
  ('EC-016','Farinha de mandioca · 1 kg','Mercearia','pacote',15,9,'Mercearia · Prateleira A12'),
  ('EC-017','Água mineral · 1,5 L','Bebidas','garrafa',24,20,'Bebidas · Prateleira B3'),
  ('EC-018','Lentilha · 500 g','Mercearia','pacote',10,7,'Mercearia · Prateleira A13'),
  ('EC-019','Ovos · cartela com 12','Frios e padaria','cartela',20,12,'Frios e padaria · Geladeira 2'),
  ('EC-020','Queijo muçarela fatiado · 150 g','Frios','pacote',8,3,'Frios · Geladeira 3'),
  ('EC-021','Açúcar cristal · 5 kg','Mercearia','pacote',8,5,'Mercearia · Prateleira A14'),
  ('EC-022','Maionese · 500 g','Mercearia','pote',12,10,'Mercearia · Prateleira A15'),
  ('EC-023','Pão de forma · 450 g','Padaria','pacote',8,4,'Padaria · Prateleira D1'),
  ('EC-024','Milho verde · 170 g','Mercearia','lata',15,18,'Mercearia · Prateleira A16'),
  ('EC-025','Cereal matinal · 300 g','Mercearia','caixa',8,6,'Mercearia · Prateleira A17'),
  ('EC-026','Detergente líquido · 500 ml','Limpeza','frasco',10,13,'Limpeza · Prateleira C2')
 ) as t(code,name,category,unit,minimum,initial_stock,location) loop
  if not exists(select 1 from public.materials where owner_id=v_owner and code=v_item.code) then
   insert into public.materials(owner_id,code,name,description,category,unit,minimum,location)
   values(v_owner,v_item.code,v_item.name,v_item.name,v_item.category,v_item.unit,v_item.minimum,v_item.location)
   returning id into v_id;
   if v_item.initial_stock>0 then
    insert into public.movements(owner_id,material_id,kind,quantity,responsible,note)
    values(v_owner,v_id,'entrada',v_item.initial_stock,'Inventário inicial','Estoque inicial');
    update public.materials set quantity=v_item.initial_stock where id=v_id;
   end if;
  end if;
 end loop;
 insert into public.suppliers(owner_id,name,contact)
 select v_owner,x.name,'Equipe comercial' from (values
  ('Distribuidora Bom Estoque'),
  ('Distribuidora Bom Vizinho'),
  ('Distribuidora Cesta Boa'),
  ('Distribuidora Grãos da Serra'),
  ('Distribuidora Planalto'),
  ('Distribuidora Ponto do Bairro'),
  ('Distribuidora Serra Forte'),
  ('Distribuidora Vale Verde')
 ) x(name)
 where not exists(select 1 from public.suppliers s where s.owner_id=v_owner and s.name=x.name);
 insert into public.offers(owner_id,material_id,supplier_id,package_description,quantity,price,quoted_at)
 select v_owner,m.id,s.id,x.pack,x.qty,x.price,current_date from (values
  ('EC-001','Distribuidora Bom Vizinho','Pacote de 5 kg',50,1675),
  ('EC-001','Distribuidora Planalto','Pacote de 5 kg',100,3270),
  ('EC-001','Distribuidora Serra Forte','Pacote de 5 kg',100,3190),
  ('EC-002','Distribuidora Cesta Boa','Pacote de 1 kg',100,690),
  ('EC-002','Distribuidora Grãos da Serra','Pacote de 1 kg',100,720),
  ('EC-002','Distribuidora Ponto do Bairro','Pacote de 1 kg',80,568),
  ('EC-004','Distribuidora Bom Estoque','Unidade de 1 L',12,60),
  ('EC-004','Distribuidora Bom Vizinho','Unidade de 1 L',24,114),
  ('EC-004','Distribuidora Planalto','Unidade de 1 L',24,120),
  ('EC-010','Distribuidora Bom Estoque','Garrafa de 900 ml',12,99),
  ('EC-010','Distribuidora Cesta Boa','Garrafa de 900 ml',24,192),
  ('EC-010','Distribuidora Vale Verde','Garrafa de 900 ml',24,184.8)
 ) x(code,supplier,pack,qty,price)
 join public.materials m on m.owner_id=v_owner and m.code=x.code
 join public.suppliers s on s.owner_id=v_owner and s.name=x.supplier
 where not exists(select 1 from public.offers y where y.owner_id=v_owner and y.material_id=m.id and y.supplier_id=s.id and y.package_description=x.pack);
end $$;
