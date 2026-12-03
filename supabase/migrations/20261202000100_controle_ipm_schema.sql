-- Controle IPM: schema isolado e aditivo. Não altera tabelas do Pedidos IPM.
create table if not exists public.ipm_daily_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  updated_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists ipm_daily_items_name_ci on public.ipm_daily_items (lower(name));

create table if not exists public.ipm_daily_entries (
  id uuid primary key default gen_random_uuid(),
  entry_date date not null,
  manager_name text not null default '',
  shift text not null default '',
  daily_item_id uuid references public.ipm_daily_items(id) on delete set null,
  product_name text not null,
  result_value numeric not null default 0,
  unit text not null default '',
  expected_value numeric,
  measured_quantity numeric,
  loss_quantity numeric,
  loss_percent numeric,
  notes text not null default '',
  status text not null default 'Registrado pelo aplicativo',
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  updated_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists ipm_daily_entries_date_product_ci on public.ipm_daily_entries (entry_date, lower(product_name));
create index if not exists ipm_daily_entries_date_idx on public.ipm_daily_entries (entry_date desc);

create table if not exists public.ipm_weekly_controls (
  id uuid primary key default gen_random_uuid(),
  year integer not null check (year between 2000 and 2200),
  month integer not null check (month between 1 and 12),
  week integer not null check (week between 1 and 4),
  indicator text not null check (indicator in ('COMPLETO','INCOMPLETO','BREAK','CONDIMENTOS','STAT','INDIRETOS','LUCRO POTENCIAL')),
  value numeric not null default 0,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  updated_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (year, month, week, indicator)
);

create table if not exists public.ipm_period_closings (
  id uuid primary key default gen_random_uuid(),
  period_type text not null check (period_type in ('QUINZENAL','MENSAL')),
  year integer not null check (year between 2000 and 2200),
  month integer not null check (month between 1 and 12),
  half integer not null default 0 check (half between 0 and 2),
  metric text not null check (metric in ('MB%','PERDA ALIMENTO','PERDA PÃES','PERDA CARNES','RENDIMENTO DO ÓLEO','GIRO DE ESTOQUE')),
  value numeric not null default 0,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  updated_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((period_type='QUINZENAL' and half in (1,2)) or (period_type='MENSAL' and half=0)),
  unique (period_type, year, month, half, metric)
);

create table if not exists public.ipm_kiosk_items (
  id uuid primary key default gen_random_uuid(),
  unit text not null check (unit in ('CENTRO','PATIO MIX')),
  code text not null default '',
  name text not null,
  active boolean not null default true,
  position integer not null default 1,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  updated_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (unit, code)
);
create unique index if not exists ipm_kiosk_items_name_ci on public.ipm_kiosk_items (unit, lower(name));

create table if not exists public.ipm_kiosk_inventory (
  id uuid primary key default gen_random_uuid(),
  count_date date not null,
  unit text not null check (unit in ('CENTRO','PATIO MIX')),
  item_id uuid not null references public.ipm_kiosk_items(id) on delete restrict,
  code text not null default '',
  item_name text not null,
  caixa numeric not null default 0 check (caixa >= 0),
  tubo numeric not null default 0 check (tubo >= 0),
  qtd_unit numeric not null default 0 check (qtd_unit >= 0),
  user_name text not null default '',
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  updated_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (count_date, unit, item_id)
);
create index if not exists ipm_kiosk_inventory_date_idx on public.ipm_kiosk_inventory (unit, count_date desc);

create table if not exists public.ipm_kiosk_waste_items (
  id uuid primary key default gen_random_uuid(),
  unit text not null check (unit in ('CENTRO','PATIO MIX')),
  waste_type text not null check (waste_type in ('COMPLETO','INCOMPLETO')),
  name text not null,
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  updated_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (unit, waste_type, name)
);

create table if not exists public.ipm_kiosk_waste (
  id uuid primary key default gen_random_uuid(),
  waste_date date not null,
  unit text not null check (unit in ('CENTRO','PATIO MIX')),
  waste_type text not null check (waste_type in ('COMPLETO','INCOMPLETO')),
  quantity numeric not null check (quantity > 0),
  note text not null default '',
  user_name text not null default '',
  item_id uuid references public.ipm_kiosk_waste_items(id) on delete set null,
  item_name text not null default '',
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists ipm_kiosk_waste_date_idx on public.ipm_kiosk_waste (unit, waste_date desc);

create table if not exists public.ipm_control_audit (
  id bigint generated always as identity primary key,
  event_type text not null,
  detail text not null default '',
  actor_id uuid references auth.users(id) on delete set null default auth.uid(),
  actor_name text not null default '',
  actor_role text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists ipm_control_audit_created_idx on public.ipm_control_audit (created_at desc);

alter table public.ipm_daily_items enable row level security;
alter table public.ipm_daily_entries enable row level security;
alter table public.ipm_weekly_controls enable row level security;
alter table public.ipm_period_closings enable row level security;
alter table public.ipm_kiosk_items enable row level security;
alter table public.ipm_kiosk_inventory enable row level security;
alter table public.ipm_kiosk_waste_items enable row level security;
alter table public.ipm_kiosk_waste enable row level security;
alter table public.ipm_control_audit enable row level security;

-- Leitura: qualquer sessão autenticada do Pedidos IPM.
create policy "ipm_daily_items_read" on public.ipm_daily_items for select to authenticated using (auth.uid() is not null);
create policy "ipm_daily_entries_read" on public.ipm_daily_entries for select to authenticated using (auth.uid() is not null);
create policy "ipm_weekly_controls_read" on public.ipm_weekly_controls for select to authenticated using (auth.uid() is not null);
create policy "ipm_period_closings_read" on public.ipm_period_closings for select to authenticated using (auth.uid() is not null);
create policy "ipm_kiosk_items_read" on public.ipm_kiosk_items for select to authenticated using (auth.uid() is not null);
create policy "ipm_kiosk_inventory_read" on public.ipm_kiosk_inventory for select to authenticated using (auth.uid() is not null);
create policy "ipm_kiosk_waste_items_read" on public.ipm_kiosk_waste_items for select to authenticated using (auth.uid() is not null);
create policy "ipm_kiosk_waste_read" on public.ipm_kiosk_waste for select to authenticated using (auth.uid() is not null);
create policy "ipm_control_audit_admin_read" on public.ipm_control_audit for select to authenticated using ((select private.current_user_role())='admin');

-- Cadastro e manutenção de itens: somente GUN/admin.
create policy "ipm_daily_items_admin_write" on public.ipm_daily_items for all to authenticated
using ((select private.current_user_role())='admin')
with check ((select private.current_user_role())='admin');
create policy "ipm_kiosk_items_admin_write" on public.ipm_kiosk_items for all to authenticated
using ((select private.current_user_role())='admin')
with check ((select private.current_user_role())='admin');
create policy "ipm_kiosk_waste_items_admin_write" on public.ipm_kiosk_waste_items for all to authenticated
using ((select private.current_user_role())='admin')
with check ((select private.current_user_role())='admin');

-- Lançamentos diários: GP/manager pode inserir; somente GUN/admin corrige histórico.
create policy "ipm_daily_entries_insert" on public.ipm_daily_entries for insert to authenticated
with check (
  (select private.current_user_role())='admin'
  or ((select private.current_user_role())='manager' and entry_date=(timezone('America/Sao_Paulo',now()))::date)
);
create policy "ipm_daily_entries_admin_update" on public.ipm_daily_entries for update to authenticated
using ((select private.current_user_role())='admin')
with check ((select private.current_user_role())='admin');

-- Controláveis e fechamentos: manager inclui no mês atual; edição de registros existentes é GUN/admin.
create policy "ipm_weekly_controls_insert" on public.ipm_weekly_controls for insert to authenticated
with check (
  (select private.current_user_role())='admin'
  or ((select private.current_user_role())='manager'
      and year=extract(year from timezone('America/Sao_Paulo',now()))::int
      and month=extract(month from timezone('America/Sao_Paulo',now()))::int)
);
create policy "ipm_weekly_controls_admin_update" on public.ipm_weekly_controls for update to authenticated
using ((select private.current_user_role())='admin')
with check ((select private.current_user_role())='admin');
create policy "ipm_period_closings_insert" on public.ipm_period_closings for insert to authenticated
with check (
  (select private.current_user_role())='admin'
  or ((select private.current_user_role())='manager'
      and year=extract(year from timezone('America/Sao_Paulo',now()))::int
      and month=extract(month from timezone('America/Sao_Paulo',now()))::int)
);
create policy "ipm_period_closings_admin_update" on public.ipm_period_closings for update to authenticated
using ((select private.current_user_role())='admin')
with check ((select private.current_user_role())='admin');

-- Inventário: GUN pode corrigir qualquer data; GP pode lançar/editar hoje e nos dois dias anteriores.
create policy "ipm_kiosk_inventory_insert" on public.ipm_kiosk_inventory for insert to authenticated
with check (
  (select private.current_user_role())='admin'
  or ((select private.current_user_role())='manager'
      and count_date between (timezone('America/Sao_Paulo',now()))::date-2 and (timezone('America/Sao_Paulo',now()))::date)
);
create policy "ipm_kiosk_inventory_update" on public.ipm_kiosk_inventory for update to authenticated
using (
  (select private.current_user_role())='admin'
  or ((select private.current_user_role())='manager'
      and count_date between (timezone('America/Sao_Paulo',now()))::date-2 and (timezone('America/Sao_Paulo',now()))::date)
)
with check (
  (select private.current_user_role())='admin'
  or ((select private.current_user_role())='manager'
      and count_date between (timezone('America/Sao_Paulo',now()))::date-2 and (timezone('America/Sao_Paulo',now()))::date)
);

create policy "ipm_kiosk_waste_insert" on public.ipm_kiosk_waste for insert to authenticated
with check ((select private.current_user_role()) in ('admin','manager'));
create policy "ipm_control_audit_insert" on public.ipm_control_audit for insert to authenticated
with check (actor_id=auth.uid());

-- Catálogos iniciais do módulo.
insert into public.ipm_daily_items(name,active)
values ('Creme crocante',true),('Refrigerante',true),('Casquinha',true),('Molho Big',true),('Cobertura',true),('Bacon',true)
on conflict do nothing;

insert into public.ipm_kiosk_waste_items(unit,waste_type,name,active)
select u.unit, v.waste_type, v.name, true
from (values ('CENTRO'),('PATIO MIX')) as u(unit)
cross join (values
 ('COMPLETO','Cascão'),('COMPLETO','Casquinha'),('COMPLETO','Flurry - Kit Kat'),
 ('COMPLETO','Flurry - M&M'),('COMPLETO','Flurry - Ovomaltine'),('COMPLETO','Top Sundae'),
 ('COMPLETO','Sundae'),('COMPLETO','Mc Shack - Chocolate'),('COMPLETO','Mc Shack - Morango'),
 ('COMPLETO','Mc Shack - Ovomaltine'),('COMPLETO','Mc Shack - Caramelo'),
 ('INCOMPLETO','Casquinha'),('INCOMPLETO','Cascão'),('INCOMPLETO','Copo de Shack'),
 ('INCOMPLETO','Copo Sundae'),('INCOMPLETO','Copo de Flurry'),('INCOMPLETO','Copo de Top Sundae'),
 ('INCOMPLETO','Água copo'),('INCOMPLETO','Outros incompletos')
) as v(waste_type,name)
on conflict do nothing;

insert into public.ipm_kiosk_items(unit,code,name,active,position)
values
('CENTRO','4810','CASCÃO MCD 240 UNIDS 10166-000',true,1),
('CENTRO','8455','GOTA CHOC LEITE KOP 2BG X 3KG 11283-002',true,2),
('CENTRO','10503','KIT KAT TRADICIONAL 96UN 07151-040',true,3),
('CENTRO','8730','M&M''S CHOCO AO LEITE 12X18X45G',true,4),
('CENTRO','10278','MMS CHOCO AO LEITE 12X18X40G 03470-108',true,5),
('CENTRO','10288','TRUFA LINGUA DE GATO DUO 5,4KG 00752-148',true,6),
('CENTRO','7792','AGUA CRYSTAL COPO CX C/ 48UN',true,7),
('CENTRO','4557','AMENDOIN 12 PACOTES 1,050 00017-013',true,8),
('CENTRO','8261','BEB LACTEA POL BAUNILHA SECO 00012-066',true,9),
('CENTRO','8260','BEB LACTEA POL CHOCOLATE SECO 00382-022',true,10),
('CENTRO','1836','BIJU BAUNILHA (WAFER) 06815-012',true,11),
('CENTRO','7642','CAFE MOIDO 50G CX C/ 52 PACOTES 00053-001',true,12),
('CENTRO','10380','CALDA BUBBLE 12KG 20105-001',true,13),
('CENTRO','8835','CANUDO PAPEL MILKSHAKE 3.000UN 03229-955',true,14),
('CENTRO','5552','CASQUINHA BDJ MCD 648 UNID 10165-003',true,15),
('CENTRO','7647','COBERTURA CARAMELO 00069-001',true,16),
('CENTRO','1834','COBERTURA CHOCOLATE 6 X 2,5KG 03017-001',true,17),
('CENTRO','7648','COBERTURA MORANGO CX C/15KG 00067-001',true,18),
('CENTRO','4506','COLHER SUNDAE 00350-059',true,19),
('CENTRO','2182','COLHER SWEET CX C/ 5000 UN 00269-049',true,20),
('CENTRO','7924','COLHER TOP FLURRY DESSERT 2000U 05478-100',true,21),
('CENTRO','5447','COPO CORTESIA 00125-096',true,22),
('CENTRO','7286','COPO MCFLURRY GENERICO 1000UN 06373-000',true,23),
('CENTRO','8248','COPO PLAS 440ML DYNAMIC 900UN 07302-000',true,24),
('CENTRO','2006','COPO SUNDAE CX.1000 EMB 50 UN 00261-033',true,25),
('CENTRO','8595','COPO SUNDAE PAPEL 00261-955',true,26),
('CENTRO','8620','COPO TOP SUNDAE PAPEL330 ML 00563-055',true,27),
('CENTRO','10366','CREME CROCANTE OVOM 3,6KG 01912-111',true,28),
('CENTRO','5859','GUARDANAPO CASQUINHA 05503-018',true,29),
('CENTRO','10504','LEITE EM PÓ 9KG 01913-036',true,30),
('CENTRO','8983','LEITE UHT INTEGRAL -12L 00075-955',true,31),
('CENTRO','8250','MCMIX 16PC X 0,6KG 06609-000',true,32),
('CENTRO','7606','OVOMALTINE FLOCOS 5MM 12X750GR 02623-001',true,33),
('CENTRO','8429','OVOMALTINE ROCKS 6UN X 2,3KG 08232-090',true,34),
('CENTRO','4879','TAMPA 550 ML CBB 10207-000',true,35)
on conflict do nothing;

-- Contagem-base que já fazia parte do código legado; inserida uma única vez no banco novo.
insert into public.ipm_kiosk_inventory(count_date,unit,item_id,code,item_name,caixa,tubo,qtd_unit,user_name)
select date '2026-11-20','CENTRO',i.id,i.code,i.name,v.caixa,v.tubo,v.qtd_unit,'Importação da planilha'
from (values
 ('4810',0::numeric,34::numeric,1::numeric),('8455',1,0,0.3),('10503',0,2,28),('8730',0,5,22),
 ('10278',0,0,0),('10288',0,0,0),('7792',0,31,7),('4557',0,1,0.5),('8261',9,1,19),
 ('8260',0,0,0),('1836',0,0,0.7),('7642',0,2,0),('10380',0,0,0),('8835',0,2500,0),
 ('5552',2,39,2),('7647',0,4,0.3),('1834',0,5,0.7),('7648',1,7,0.4),('4506',0,600,0),
 ('2182',0,0,0),('7924',0,700,0),('5447',0,0,0),('7286',1,0,39),('8248',0,11,52),
 ('2006',0,0,0),('8595',0,17,74),('8620',1,13,49),('10366',2,4,0.1),('5859',2,0,0),
 ('10504',0,10,0.5),('8983',0,0,0.6),('8250',0,12,0.8),('7606',0,9,0.9),('8429',1,2,2.3),('4879',0,0,0)
) as v(code,caixa,tubo,qtd_unit)
join public.ipm_kiosk_items i on i.unit='CENTRO' and i.code=v.code
on conflict (count_date,unit,item_id) do nothing;
