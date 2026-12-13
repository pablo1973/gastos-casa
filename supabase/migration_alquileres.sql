-- Etapa 1: ingresos y contratos de alquiler
-- Ejecutar UNA vez en Supabase > SQL Editor (proyecto gcasa). No toca tablas existentes.

create table if not exists leases (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households on delete cascade,
  property_id uuid not null references properties on delete cascade,
  tenant_name text not null,
  tenant_contact text,
  start_date date not null,
  end_date date,
  due_day int not null default 10 check (due_day between 1 and 28),
  currency text not null default 'ARS',
  initial_amount numeric(14,2) not null check (initial_amount > 0),
  current_amount numeric(14,2) not null check (current_amount > 0),
  adjust_every_months int not null default 3 check (adjust_every_months between 1 and 24),
  index_type text not null default 'ICL' check (index_type in ('ICL','IPC','FIJO','MANUAL','NINGUNO')),
  fixed_rate numeric(7,3),                 -- % por ajuste, solo si index_type = 'FIJO'
  last_adjust_date date,                   -- fecha del último ajuste aplicado (null = nunca)
  active boolean not null default true,
  notes text,
  created_at timestamptz default now()
);
create index if not exists leases_hh on leases (household_id, property_id);

create table if not exists lease_adjustments (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households on delete cascade,
  lease_id uuid not null references leases on delete cascade,
  applied_on date not null,                -- fecha de ajuste según contrato
  old_amount numeric(14,2) not null,
  new_amount numeric(14,2) not null,
  pct numeric(8,3) not null,
  source text not null,                    -- 'ICL', 'FIJO', 'MANUAL'
  created_at timestamptz default now()
);

create table if not exists incomes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households on delete cascade,
  property_id uuid references properties on delete set null,
  lease_id uuid references leases on delete cascade,
  description text not null default '',
  amount numeric(14,2) not null check (amount >= 0),
  currency text not null default 'ARS',
  due_date date not null,
  collected_at date,
  created_at timestamptz default now()
);
create index if not exists incomes_hh on incomes (household_id, due_date);

alter table leases enable row level security;
alter table lease_adjustments enable row level security;
alter table incomes enable row level security;

create policy lease_all on leases for all using (is_member(household_id)) with check (is_member(household_id));
create policy ladj_all on lease_adjustments for all using (is_member(household_id)) with check (is_member(household_id));
create policy inc_all on incomes for all using (is_member(household_id)) with check (is_member(household_id));

grant select, insert, update, delete on leases, lease_adjustments, incomes to authenticated;
