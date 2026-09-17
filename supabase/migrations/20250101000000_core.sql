-- =============================================================================
-- TAG Sales Intelligence — 01 Core
-- Extensions, enums, shared helper functions, audit plumbing, master data.
-- =============================================================================

create extension if not exists "pgcrypto";      -- gen_random_uuid()
create extension if not exists "pg_trgm";       -- fuzzy item-name search

-- -----------------------------------------------------------------------------
-- Enums
-- -----------------------------------------------------------------------------
do $$ begin
  create type app_role as enum ('admin', 'viewer');
exception when duplicate_object then null; end $$;

do $$ begin
  create type event_scope as enum ('all', 'brand', 'store');
exception when duplicate_object then null; end $$;

do $$ begin
  create type upload_status as enum ('pending', 'complete', 'failed', 'rolled_back');
exception when duplicate_object then null; end $$;

do $$ begin
  create type file_type as enum (
    'product_mix',
    'sales_hourly',
    'sales_transactions',
    'item_costs',
    'recipes',
    'ingredients'
  );
exception when duplicate_object then null; end $$;

-- -----------------------------------------------------------------------------
-- Allowlist. This table is the gate: an email that is not here (and active)
-- cannot read a single row, whatever Supabase Auth thinks of it.
-- -----------------------------------------------------------------------------
create table if not exists app_users (
  email         text primary key,
  display_name  text,
  role          app_role not null default 'viewer',
  active        boolean  not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint app_users_email_lowercase check (email = lower(email))
);

comment on table app_users is
  'Login allowlist. role controls EDITING only — every signed-in user sees all data.';

-- -----------------------------------------------------------------------------
-- Identity helpers.
--
-- security definer so that policies on other tables can consult app_users
-- without app_users'' own policies recursing. search_path is pinned so a
-- caller cannot shadow `app_users` with a temp table.
-- -----------------------------------------------------------------------------
create or replace function auth_email()
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select lower(nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'email', ''));
$$;

create or replace function is_app_user()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from app_users u
    where u.email = auth_email() and u.active
  );
$$;

create or replace function is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from app_users u
    where u.email = auth_email() and u.active and u.role = 'admin'
  );
$$;

comment on function is_app_user is 'True when the JWT email is on the active allowlist.';
comment on function is_admin is 'True when the JWT email is an active admin. Governs writes only.';

-- -----------------------------------------------------------------------------
-- Shared triggers
-- -----------------------------------------------------------------------------
create or replace function touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Stamps created_by / updated_by with the acting user's email. Tables opt in by
-- having the columns; the trigger is attached explicitly where §8 requires an
-- audit trail (events, costing, recipes, uploads).
create or replace function stamp_actor()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce(new.created_by, auth_email());
  else
    new.created_by := old.created_by;
  end if;
  new.updated_by := auth_email();
  return new;
end;
$$;

-- Generic row-level history. Small tables only (events, costs, recipes) — the
-- sales tables are versioned by upload_id + rollback instead.
create table if not exists audit_log (
  id          bigserial primary key,
  table_name  text        not null,
  row_id      uuid,
  action      text        not null check (action in ('INSERT','UPDATE','DELETE')),
  actor       text,
  old_row     jsonb,
  new_row     jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists audit_log_table_row_idx on audit_log (table_name, row_id, created_at desc);

create or replace function write_audit_log()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_old jsonb := case when tg_op = 'INSERT' then null else to_jsonb(old) end;
  v_new jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) end;
begin
  insert into audit_log (table_name, row_id, action, actor, old_row, new_row)
  values (
    tg_table_name,
    coalesce((v_new ->> 'id')::uuid, (v_old ->> 'id')::uuid),
    tg_op,
    auth_email(),
    v_old,
    v_new
  );
  return coalesce(new, old);
end;
$$;

-- -----------------------------------------------------------------------------
-- Guard: never leave the system without an admin who can get back in.
-- -----------------------------------------------------------------------------
create or replace function assert_admin_remains()
returns trigger
language plpgsql
as $$
begin
  if not exists (
    select 1 from app_users where active and role = 'admin'
  ) then
    raise exception 'At least one active admin must remain';
  end if;
  return null;
end;
$$;

drop trigger if exists app_users_admin_guard on app_users;
create constraint trigger app_users_admin_guard
  after update or delete on app_users
  deferrable initially deferred
  for each row execute function assert_admin_remains();

drop trigger if exists app_users_touch on app_users;
create trigger app_users_touch before update on app_users
  for each row execute function touch_updated_at();

-- -----------------------------------------------------------------------------
-- Master data
-- -----------------------------------------------------------------------------
create table if not exists brands (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  cuisine    text,
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists stores (
  id           uuid primary key default gen_random_uuid(),
  brand_id     uuid not null references brands(id) on delete restrict,
  name         text not null,
  code         text,
  location     text,
  opening_date date,
  closing_date date,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint stores_name_unique_per_brand unique (brand_id, name),
  constraint stores_dates_ordered check (closing_date is null or opening_date is null or closing_date >= opening_date)
);

create unique index if not exists stores_code_key on stores (lower(code)) where code is not null;
create index if not exists stores_brand_idx on stores (brand_id);

-- Self-referencing tree: Food > Breads, Beverages > Coffee.
create table if not exists categories (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  parent_id  uuid references categories(id) on delete restrict,
  sort       int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists categories_name_per_parent
  on categories (coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(name));

create table if not exists items (
  id          uuid primary key default gen_random_uuid(),
  brand_id    uuid not null references brands(id) on delete restrict,
  code        text,
  name        text not null,
  category_id uuid references categories(id) on delete set null,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint items_name_unique_per_brand unique (brand_id, name)
);

create unique index if not exists items_code_per_brand
  on items (brand_id, lower(code)) where code is not null;
create index if not exists items_category_idx on items (category_id);
create index if not exists items_name_trgm on items using gin (name gin_trgm_ops);

-- Editable service periods. end_hour is exclusive: Breakfast 6–10 covers 06:00–09:59.
create table if not exists dayparts (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  start_hour smallint not null check (start_hour between 0 and 23),
  end_hour   smallint not null check (end_hour between 1 and 24),
  sort       int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint dayparts_hours_ordered check (end_hour > start_hour)
);

do $$
declare t text;
begin
  foreach t in array array['brands','stores','categories','items','dayparts'] loop
    execute format('drop trigger if exists %I_touch on %I', t, t);
    execute format('create trigger %I_touch before update on %I for each row execute function touch_updated_at()', t, t);
  end loop;
end $$;
