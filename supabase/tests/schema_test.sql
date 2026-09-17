-- =============================================================================
-- Schema and RLS tests.
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/schema_test.sql
--
-- Runs inside a transaction that is rolled back, so it is safe against any
-- database whose migrations are applied. Every check raises on failure.
-- =============================================================================

begin;

create or replace function _assert(cond boolean, what text)
returns void language plpgsql as $$
begin
  if cond is distinct from true then
    raise exception 'FAILED: %', what;
  end if;
  raise notice '  ok  %', what;
end $$;

-- Act as `name`, the way PostgREST does: role + JWT claims.
create or replace function _become(email text)
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    case when email is null then '' else json_build_object('email', email)::text end,
    true);
end $$;

-- -----------------------------------------------------------------------------
-- Fixtures, created as the owner (which bypasses RLS).
-- -----------------------------------------------------------------------------
insert into app_users (email, display_name, role, active) values
  ('admin@test.local',  'Test Admin',  'admin',  true),
  ('viewer@test.local', 'Test Viewer', 'viewer', true),
  ('revoked@test.local','Ex Colleague','viewer', false)
on conflict (email) do nothing;

insert into brands (id, name, cuisine)
values ('11111111-1111-1111-1111-111111111111', 'Test Brand', 'Test')
on conflict do nothing;

insert into stores (id, brand_id, name, code, opening_date)
values ('22222222-2222-2222-2222-222222222222',
        '11111111-1111-1111-1111-111111111111', 'Test Store', 'TS1', '2025-01-01')
on conflict do nothing;

insert into items (id, brand_id, name)
values ('33333333-3333-3333-3333-333333333333',
        '11111111-1111-1111-1111-111111111111', 'Test Loaf')
on conflict do nothing;

insert into item_aliases (id, brand_id, raw_name, item_id)
values ('44444444-4444-4444-4444-444444444444',
        '11111111-1111-1111-1111-111111111111', 'TEST LOAF', '33333333-3333-3333-3333-333333333333')
on conflict do nothing;

insert into uploads (id, file_name, file_type, status)
values ('55555555-5555-5555-5555-555555555555', 'test.xlsx', 'product_mix', 'complete')
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- 1. Identity helpers
-- -----------------------------------------------------------------------------
\echo '1. identity helpers'
select _become('admin@test.local');
select _assert(auth_email() = 'admin@test.local', 'auth_email reads the JWT');
select _assert(is_app_user(), 'admin is an app user');
select _assert(is_admin(), 'admin is an admin');

select _become('viewer@test.local');
select _assert(is_app_user(), 'viewer is an app user');
select _assert(not is_admin(), 'viewer is not an admin');

select _become('revoked@test.local');
select _assert(not is_app_user(), 'a deactivated user is not an app user');

select _become('stranger@test.local');
select _assert(not is_app_user(), 'an unknown email is not an app user');

select _become('ADMIN@TEST.LOCAL');
select _assert(is_admin(), 'email matching is case-insensitive');

-- -----------------------------------------------------------------------------
-- 2. Reads: everyone allowlisted sees everything; nobody else sees anything
-- -----------------------------------------------------------------------------
\echo '2. read access'
set local role authenticated;

select _become('viewer@test.local');
select _assert((select count(*) from brands) > 0, 'viewer reads brands');
select _assert((select count(*) from stores) > 0, 'viewer reads stores');
select _assert((select count(*) from items) > 0, 'viewer reads items');

select _become('stranger@test.local');
select _assert((select count(*) from brands) = 0, 'a stranger reads no brands');
select _assert((select count(*) from stores) = 0, 'a stranger reads no stores');
select _assert((select count(*) from app_users) = 0, 'a stranger reads no users');

select _become('revoked@test.local');
select _assert((select count(*) from brands) = 0, 'a revoked user reads no brands');

-- -----------------------------------------------------------------------------
-- 3. Writes: master data is admin-only
-- -----------------------------------------------------------------------------
\echo '3. write access'
select _become('viewer@test.local');
do $$
begin
  insert into brands (name) values ('Viewer Should Not Manage This');
  raise exception 'FAILED: viewer inserted a brand';
exception
  when insufficient_privilege then raise notice '  ok  viewer cannot insert a brand';
end $$;

do $$
begin
  update stores set name = 'Renamed By Viewer'
   where id = '22222222-2222-2222-2222-222222222222';
  if found then raise exception 'FAILED: viewer updated a store'; end if;
  raise notice '  ok  viewer cannot update a store';
end $$;

select _become('admin@test.local');
insert into brands (name) values ('Admin Made This');
select _assert((select count(*) from brands where name = 'Admin Made This') = 1,
               'admin can insert a brand');

-- -----------------------------------------------------------------------------
-- 4. Events are the deliberate exception: viewers may edit them
-- -----------------------------------------------------------------------------
\echo '4. events are viewer-writable'
select _become('viewer@test.local');
insert into events (title, event_type, start_date, end_date, scope, remarks)
values ('Valentine''s 2025', 'seasonal', '2025-02-14', '2025-02-14', 'all', 'Set menu');
select _assert((select count(*) from events where title = 'Valentine''s 2025') = 1,
               'viewer can add an event');

update events set remarks = 'Set menu, both seatings' where title = 'Valentine''s 2025';
select _assert((select remarks from events where title = 'Valentine''s 2025')
               = 'Set menu, both seatings', 'viewer can edit an event');

select _assert((select created_by from events where title = 'Valentine''s 2025')
               = 'viewer@test.local', 'the event records who created it');

select _become('stranger@test.local');
do $$
begin
  insert into events (title, event_type, start_date, end_date, scope)
  values ('Not Allowed', 'other', '2025-01-01', '2025-01-01', 'all');
  raise exception 'FAILED: a stranger inserted an event';
exception
  when insufficient_privilege then raise notice '  ok  a stranger cannot add an event';
end $$;

reset role;

-- -----------------------------------------------------------------------------
-- 5. The audit trail is written and cannot be forged
-- -----------------------------------------------------------------------------
\echo '5. audit trail'
select _assert(
  (select count(*) from audit_log where table_name = 'events' and action = 'INSERT') >= 1,
  'inserting an event writes an audit row');
select _assert(
  (select count(*) from audit_log where table_name = 'events' and action = 'UPDATE') >= 1,
  'updating an event writes an audit row');

set local role authenticated;
select _become('admin@test.local');
do $$
begin
  insert into audit_log (table_name, action, actor) values ('events', 'DELETE', 'forged');
  raise exception 'FAILED: audit_log accepted a hand-written row';
exception
  when insufficient_privilege then raise notice '  ok  audit_log has no insert policy, even for admins';
end $$;
reset role;

-- -----------------------------------------------------------------------------
-- 6. The last admin cannot be removed
-- -----------------------------------------------------------------------------
\echo '6. last-admin guard'
-- The guard is a DEFERRED constraint trigger, so in production it fires when
-- PostgREST commits the request. Forcing it IMMEDIATE is how the test sees it.
do $$
begin
  begin
    update app_users set role = 'viewer' where role = 'admin';
    set constraints all immediate;
    raise exception 'FAILED: demoted every admin';
  exception
    when raise_exception then
      if sqlerrm like '%active admin%' then
        raise notice '  ok  demoting the last admin is refused';
      else
        raise;
      end if;
  end;
end $$;

-- Demoting one admin while another remains is fine.
insert into app_users (email, display_name, role, active)
values ('admin2@test.local', 'Second Admin', 'admin', true);
update app_users set role = 'viewer' where email = 'admin2@test.local';
select _assert((select role from app_users where email = 'admin2@test.local') = 'viewer',
               'an admin can be demoted while another admin remains');

-- -----------------------------------------------------------------------------
-- 7. Sales grain: one row per date + store + item + hour, "no hour" included
-- -----------------------------------------------------------------------------
\echo '7. sales grain'
insert into sales_items (business_date, store_id, item_alias_id, hour, qty, net_amount, upload_id)
values ('2025-01-15', '22222222-2222-2222-2222-222222222222',
        '44444444-4444-4444-4444-444444444444', null, 10, 1000, '55555555-5555-5555-5555-555555555555');

do $$
begin
  insert into sales_items (business_date, store_id, item_alias_id, hour, qty, net_amount, upload_id)
  values ('2025-01-15', '22222222-2222-2222-2222-222222222222',
          '44444444-4444-4444-4444-444444444444', null, 5, 500, '55555555-5555-5555-5555-555555555555');
  raise exception 'FAILED: duplicate day-level row accepted';
exception
  when unique_violation then raise notice '  ok  a duplicate day-level row is rejected (null hour is a real key)';
end $$;

-- The same day at a specific hour is a different grain and must be allowed.
insert into sales_items (business_date, store_id, item_alias_id, hour, qty, net_amount, upload_id)
values ('2025-01-15', '22222222-2222-2222-2222-222222222222',
        '44444444-4444-4444-4444-444444444444', 9, 4, 400, '55555555-5555-5555-5555-555555555555');
select _assert((select count(*) from sales_items) = 2, 'an hourly row coexists with the day-level row');

-- Rollback is a delete of the upload.
delete from uploads where id = '55555555-5555-5555-5555-555555555555';
select _assert((select count(*) from sales_items) = 0, 'deleting an upload rolls back its rows');

-- -----------------------------------------------------------------------------
-- 8. Unmapped items are still stored
-- -----------------------------------------------------------------------------
\echo '8. unmapped items'
insert into item_aliases (brand_id, raw_name, item_id)
values ('11111111-1111-1111-1111-111111111111', 'MYSTERY PASTRY', null);
select _assert(
  (select count(*) from item_aliases
    where raw_name = 'MYSTERY PASTRY' and item_id is null) = 1,
  'an unmapped POS name is stored with a null item');

-- -----------------------------------------------------------------------------
-- 9. Costing shape
-- -----------------------------------------------------------------------------
\echo '9. costing'
do $$
begin
  insert into item_costs (item_id, month, unit_cost)
  values ('33333333-3333-3333-3333-333333333333', '2025-01-15', 12.5);
  raise exception 'FAILED: a mid-month costing date was accepted';
exception
  when check_violation then raise notice '  ok  costing months must be the 1st';
end $$;

insert into item_costs (item_id, month, unit_cost, selling_price)
values ('33333333-3333-3333-3333-333333333333', '2025-01-01', 12.5, 45);
insert into item_costs (item_id, month, store_id, unit_cost)
values ('33333333-3333-3333-3333-333333333333', '2025-01-01',
        '22222222-2222-2222-2222-222222222222', 13.75);
select _assert((select count(*) from item_costs) = 2,
               'a store-specific cost sits alongside the group cost');

-- -----------------------------------------------------------------------------
-- 10. Recipe versions may not overlap in time
-- -----------------------------------------------------------------------------
\echo '10. recipe versions'
insert into recipes (id, item_id, version, effective_from, effective_to)
values ('66666666-6666-6666-6666-666666666666',
        '33333333-3333-3333-3333-333333333333', 1, '2025-01-01', '2025-06-30');

do $$
begin
  insert into recipes (item_id, version, effective_from, effective_to)
  values ('33333333-3333-3333-3333-333333333333', 2, '2025-06-01', null);
  raise exception 'FAILED: overlapping recipe versions accepted';
exception
  when exclusion_violation then raise notice '  ok  overlapping recipe versions are rejected';
end $$;

insert into recipes (item_id, version, effective_from)
values ('33333333-3333-3333-3333-333333333333', 2, '2025-07-01');
select _assert((select count(*) from recipes where item_id = '33333333-3333-3333-3333-333333333333') = 2,
               'a later, non-overlapping version is accepted');

do $$
begin
  insert into recipe_lines (recipe_id, ingredient_id, sub_recipe_id, qty, uom)
  values ('66666666-6666-6666-6666-666666666666', null, null, 1, 'g');
  raise exception 'FAILED: a recipe line with no target was accepted';
exception
  when check_violation then raise notice '  ok  a recipe line needs an ingredient or a sub-recipe';
end $$;

-- -----------------------------------------------------------------------------
-- 11. Events must name what they are scoped to
-- -----------------------------------------------------------------------------
\echo '11. event scope'
do $$
begin
  insert into events (title, event_type, start_date, end_date, scope)
  values ('Brand promo with no brand', 'promo', '2025-03-01', '2025-03-07', 'brand');
  raise exception 'FAILED: brand-scoped event without a brand accepted';
exception
  when check_violation then raise notice '  ok  a brand-scoped event must name a brand';
end $$;

do $$
begin
  insert into events (title, event_type, start_date, end_date, scope)
  values ('Backwards', 'other', '2025-03-07', '2025-03-01', 'all');
  raise exception 'FAILED: an event ending before it starts was accepted';
exception
  when check_violation then raise notice '  ok  an event cannot end before it starts';
end $$;

-- -----------------------------------------------------------------------------
-- 12. Unit conversions
-- -----------------------------------------------------------------------------
\echo '12. unit conversions'
select _assert((select factor from uoms where code = 'kg') = 1000, 'kg converts to 1000 g');
select _assert((select base_code from uoms where code = 'l') = 'ml', 'litres are based on millilitres');
select _assert((select count(*) from uoms where code = base_code) = 3, 'there are three base units');

\echo ''
\echo 'All schema and RLS tests passed.'

rollback;
