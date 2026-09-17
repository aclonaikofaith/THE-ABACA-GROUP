-- =============================================================================
-- TAG Sales Intelligence — 02 Transactional data
-- Uploads, item aliases, the three sales grains, costing, recipes, events.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Uploads. Every inserted sales row carries upload_id so a bad import is one
-- delete away from being undone (§4.2.7).
-- -----------------------------------------------------------------------------
create table if not exists uploads (
  id          uuid primary key default gen_random_uuid(),
  file_name   text not null,
  file_type   file_type not null,
  brand_id    uuid references brands(id) on delete set null,
  date_from   date,
  date_to     date,
  row_count   int not null default 0,
  error_count int not null default 0,
  status      upload_status not null default 'pending',
  notes       text,
  created_by  text,
  updated_by  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists uploads_recent_idx on uploads (created_at desc);
create index if not exists uploads_type_idx on uploads (file_type, status);

-- Saved column mappings so the monthly upload is one click (§4.2.3).
create table if not exists import_mappings (
  id         uuid primary key default gen_random_uuid(),
  file_type  file_type not null,
  brand_id   uuid references brands(id) on delete cascade,
  mapping    jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists import_mappings_unique
  on import_mappings (file_type, coalesce(brand_id, '00000000-0000-0000-0000-000000000000'::uuid));

-- -----------------------------------------------------------------------------
-- Item aliases. Sales rows point HERE, never at items directly, so a row whose
-- POS name is not yet mapped is still stored and joins in automatically the
-- moment an admin links the alias (§4.3).
-- -----------------------------------------------------------------------------
create table if not exists item_aliases (
  id         uuid primary key default gen_random_uuid(),
  brand_id   uuid not null references brands(id) on delete restrict,
  raw_name   text not null,
  raw_code   text,
  item_id    uuid references items(id) on delete set null,   -- null = unmapped
  first_seen timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists item_aliases_unique
  on item_aliases (brand_id, lower(raw_name), lower(coalesce(raw_code, '')));
create index if not exists item_aliases_unmapped_idx on item_aliases (brand_id) where item_id is null;
create index if not exists item_aliases_item_idx on item_aliases (item_id);

-- -----------------------------------------------------------------------------
-- Sales — product mix (per store, per day, per item, optionally per hour)
-- -----------------------------------------------------------------------------
create table if not exists sales_items (
  id            uuid primary key default gen_random_uuid(),
  business_date date not null,
  store_id      uuid not null references stores(id) on delete restrict,
  item_alias_id uuid not null references item_aliases(id) on delete restrict,
  hour          smallint check (hour between 0 and 23),
  -- generated key so the uniqueness rule can treat "no hour" as a real value
  hour_key      smallint generated always as (coalesce(hour, -1)) stored,
  qty           numeric(14,3) not null default 0,
  gross_amount  numeric(14,2) not null default 0,
  discount      numeric(14,2) not null default 0,
  net_amount    numeric(14,2) not null default 0,
  upload_id     uuid not null references uploads(id) on delete cascade,
  created_at    timestamptz not null default now(),
  constraint sales_items_grain_unique unique (business_date, store_id, item_alias_id, hour_key)
);

create index if not exists sales_items_date_store_idx on sales_items (business_date, store_id);
create index if not exists sales_items_alias_date_idx on sales_items (item_alias_id, business_date);
create index if not exists sales_items_store_date_alias_idx on sales_items (store_id, business_date, item_alias_id);
create index if not exists sales_items_upload_idx on sales_items (upload_id);

-- -----------------------------------------------------------------------------
-- Sales — per hour
-- -----------------------------------------------------------------------------
create table if not exists sales_hourly (
  id            uuid primary key default gen_random_uuid(),
  business_date date not null,
  store_id      uuid not null references stores(id) on delete restrict,
  hour          smallint not null check (hour between 0 and 23),
  txn_count     int not null default 0,
  guest_count   int,
  net_sales     numeric(14,2) not null default 0,
  upload_id     uuid not null references uploads(id) on delete cascade,
  created_at    timestamptz not null default now(),
  constraint sales_hourly_grain_unique unique (business_date, store_id, hour)
);

create index if not exists sales_hourly_date_store_idx on sales_hourly (business_date, store_id);
create index if not exists sales_hourly_upload_idx on sales_hourly (upload_id);

-- -----------------------------------------------------------------------------
-- Sales — per transaction
-- -----------------------------------------------------------------------------
create table if not exists sales_transactions (
  id            uuid primary key default gen_random_uuid(),
  business_date date not null,
  store_id      uuid not null references stores(id) on delete restrict,
  txn_time      time,
  receipt_no    text,
  pax           int,
  order_type    text,
  payment_type  text,
  net_amount    numeric(14,2) not null default 0,
  upload_id     uuid not null references uploads(id) on delete cascade,
  created_at    timestamptz not null default now()
);

create index if not exists sales_transactions_date_store_idx on sales_transactions (business_date, store_id);
create index if not exists sales_transactions_upload_idx on sales_transactions (upload_id);
create unique index if not exists sales_transactions_receipt_unique
  on sales_transactions (store_id, business_date, receipt_no) where receipt_no is not null;

-- -----------------------------------------------------------------------------
-- Costing. store_id null = group-wide cost; a store-specific row wins (§6).
-- month is always the 1st of the month.
-- -----------------------------------------------------------------------------
create table if not exists item_costs (
  id            uuid primary key default gen_random_uuid(),
  item_id       uuid not null references items(id) on delete cascade,
  month         date not null,
  store_id      uuid references stores(id) on delete cascade,
  unit_cost     numeric(14,4) not null,
  selling_price numeric(14,4),
  upload_id     uuid references uploads(id) on delete set null,
  created_by    text,
  updated_by    text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint item_costs_month_is_first check (month = date_trunc('month', month)::date),
  constraint item_costs_unit_cost_sane check (unit_cost >= 0)
);

create unique index if not exists item_costs_unique
  on item_costs (item_id, month, coalesce(store_id, '00000000-0000-0000-0000-000000000000'::uuid));
create index if not exists item_costs_month_idx on item_costs (month, item_id);

-- -----------------------------------------------------------------------------
-- Units, ingredients, recipes
-- -----------------------------------------------------------------------------
create table if not exists uoms (
  code       text primary key,
  name       text not null,
  base_code  text not null references uoms(code) on delete restrict,
  factor     numeric(18,6) not null default 1 check (factor > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column uoms.factor is
  'Multiply a qty in this UOM by factor to get the qty in base_code. A base UOM has base_code = code and factor = 1.';

create table if not exists ingredients (
  id         uuid primary key default gen_random_uuid(),
  code       text,
  name       text not null unique,
  category   text,
  base_uom   text not null references uoms(code) on delete restrict,
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists ingredients_code_key on ingredients (lower(code)) where code is not null;
create index if not exists ingredients_category_idx on ingredients (category);

create table if not exists ingredient_costs (
  id                uuid primary key default gen_random_uuid(),
  ingredient_id     uuid not null references ingredients(id) on delete cascade,
  month             date not null,
  cost_per_base_uom numeric(14,6) not null check (cost_per_base_uom >= 0),
  created_by        text,
  updated_by        text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint ingredient_costs_month_is_first check (month = date_trunc('month', month)::date),
  constraint ingredient_costs_unique unique (ingredient_id, month)
);

create table if not exists recipes (
  id             uuid primary key default gen_random_uuid(),
  item_id        uuid not null references items(id) on delete cascade,
  version        int not null default 1,
  effective_from date not null,
  effective_to   date,
  yield_qty      numeric(14,4) not null default 1 check (yield_qty > 0),
  notes          text,
  created_by     text,
  updated_by     text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint recipes_version_unique unique (item_id, version),
  constraint recipes_dates_ordered check (effective_to is null or effective_to >= effective_from)
);

-- One live recipe per item per day: versions may not overlap in time.
create extension if not exists btree_gist;
alter table recipes drop constraint if exists recipes_no_overlap;
alter table recipes add constraint recipes_no_overlap
  exclude using gist (
    item_id with =,
    daterange(effective_from, effective_to, '[]') with &&
  );

create index if not exists recipes_item_idx on recipes (item_id, effective_from desc);

create table if not exists recipe_lines (
  id            uuid primary key default gen_random_uuid(),
  recipe_id     uuid not null references recipes(id) on delete cascade,
  ingredient_id uuid references ingredients(id) on delete restrict,
  sub_recipe_id uuid references recipes(id) on delete restrict,
  qty           numeric(14,4) not null check (qty > 0),
  uom           text references uoms(code) on delete restrict,
  waste_pct     numeric(6,3) not null default 0 check (waste_pct >= 0 and waste_pct < 100),
  sort          int not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- exactly one of ingredient_id / sub_recipe_id, and an ingredient line needs a UOM
  constraint recipe_lines_one_target check (
    (ingredient_id is not null and sub_recipe_id is null and uom is not null)
    or (ingredient_id is null and sub_recipe_id is not null)
  ),
  constraint recipe_lines_no_self_reference check (sub_recipe_id is null or sub_recipe_id <> recipe_id)
);

create index if not exists recipe_lines_recipe_idx on recipe_lines (recipe_id);
create index if not exists recipe_lines_ingredient_idx on recipe_lines (ingredient_id);

-- -----------------------------------------------------------------------------
-- Events & remarks
-- -----------------------------------------------------------------------------
create table if not exists event_types (
  code       text primary key,
  label      text not null,
  color      text not null default '#5c5c5a',
  sort       int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists events (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  event_type  text not null references event_types(code) on delete restrict,
  start_date  date not null,
  end_date    date not null,
  scope       event_scope not null default 'all',
  brand_id    uuid references brands(id) on delete cascade,
  store_id    uuid references stores(id) on delete cascade,
  remarks     text,
  created_by  text,
  updated_by  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint events_dates_ordered check (end_date >= start_date),
  constraint events_scope_target check (
    (scope = 'all'   and brand_id is null and store_id is null)
    or (scope = 'brand' and brand_id is not null and store_id is null)
    or (scope = 'store' and store_id is not null)
  )
);

create index if not exists events_range_idx on events (start_date, end_date);
create index if not exists events_type_idx on events (event_type, start_date);

-- -----------------------------------------------------------------------------
-- Triggers: updated_at everywhere, actor stamps + audit where §8 requires them
-- -----------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'uploads','import_mappings','item_aliases','item_costs','uoms','ingredients',
    'ingredient_costs','recipes','recipe_lines','event_types','events'
  ] loop
    execute format('drop trigger if exists %I_touch on %I', t, t);
    execute format('create trigger %I_touch before update on %I for each row execute function touch_updated_at()', t, t);
  end loop;

  foreach t in array array['uploads','item_costs','ingredient_costs','recipes','events'] loop
    execute format('drop trigger if exists %I_actor on %I', t, t);
    execute format('create trigger %I_actor before insert or update on %I for each row execute function stamp_actor()', t, t);
  end loop;

  foreach t in array array['item_costs','ingredient_costs','recipes','recipe_lines','events'] loop
    execute format('drop trigger if exists %I_audit on %I', t, t);
    execute format('create trigger %I_audit after insert or update or delete on %I for each row execute function write_audit_log()', t, t);
  end loop;
end $$;
