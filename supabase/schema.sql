-- Ejecutar completo en Supabase > SQL Editor (una sola vez)

create extension if not exists pgcrypto;

create table households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique default substr(md5(random()::text), 1, 8),
  created_at timestamptz default now()
);

create table household_members (
  household_id uuid references households on delete cascade,
  user_id uuid references auth.users on delete cascade,
  primary key (household_id, user_id)
);

create table properties (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households on delete cascade,
  name text not null,
  created_at timestamptz default now()
);

create table categories (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households on delete cascade,
  name text not null,
  unique (household_id, name)
);

create table expenses (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households on delete cascade,
  property_id uuid references properties on delete set null,
  category_id uuid references categories on delete set null,
  description text not null default '',
  amount numeric(14,2) not null check (amount >= 0),
  currency text not null default 'ARS',
  due_date date not null,
  paid_at date,
  recurrence text not null default 'none' check (recurrence in ('none','monthly','bimonthly','yearly')),
  notes text,
  created_at timestamptz default now()
);
create index on expenses (household_id, due_date);

create table plans (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households on delete cascade,
  property_id uuid references properties on delete set null,
  category_id uuid references categories on delete set null,
  name text not null,
  total numeric(14,2) not null check (total > 0),
  currency text not null default 'ARS',
  installments int not null check (installments > 0),
  annual_rate numeric(7,3) not null default 0,   -- TNA %
  first_due date not null,
  notes text,
  created_at timestamptz default now()
);

create table installments (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references plans on delete cascade,
  household_id uuid not null references households on delete cascade,
  number int not null,
  due_date date not null,
  principal numeric(14,2) not null,
  interest numeric(14,2) not null,
  amount numeric(14,2) not null,
  paid_at date,
  unique (plan_id, number)
);
create index on installments (household_id, due_date);

-- RLS -----------------------------------------------------------
create or replace function is_member(h uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from household_members where household_id = h and user_id = auth.uid());
$$;

alter table households enable row level security;
alter table household_members enable row level security;
alter table properties enable row level security;
alter table categories enable row level security;
alter table expenses enable row level security;
alter table plans enable row level security;
alter table installments enable row level security;

create policy hh_sel on households for select using (is_member(id));
create policy hh_upd on households for update using (is_member(id));
create policy mem_sel on household_members for select using (user_id = auth.uid() or is_member(household_id));

create policy prop_all on properties for all using (is_member(household_id)) with check (is_member(household_id));
create policy cat_all on categories for all using (is_member(household_id)) with check (is_member(household_id));
create policy exp_all on expenses for all using (is_member(household_id)) with check (is_member(household_id));
create policy plan_all on plans for all using (is_member(household_id)) with check (is_member(household_id));
create policy inst_all on installments for all using (is_member(household_id)) with check (is_member(household_id));

-- Crear hogar (con categorías base) y unirse por código ----------
create or replace function create_household(hname text) returns uuid
language plpgsql security definer set search_path = public as $$
declare h uuid;
begin
  if auth.uid() is null then raise exception 'no autenticado'; end if;
  insert into households (name) values (hname) returning id into h;
  insert into household_members values (h, auth.uid());
  insert into categories (household_id, name)
    select h, unnest(array['ABL','Gas','Electricidad','Agua','Internet','Expensas','Colegio','Alimentos','Seguros','Impuestos','Otros']);
  return h;
end $$;

create or replace function join_household(code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare h uuid;
begin
  if auth.uid() is null then raise exception 'no autenticado'; end if;
  select id into h from households where invite_code = code;
  if h is null then raise exception 'código inválido'; end if;
  insert into household_members values (h, auth.uid()) on conflict do nothing;
  return h;
end $$;

grant execute on function create_household(text), join_household(text) to authenticated;
