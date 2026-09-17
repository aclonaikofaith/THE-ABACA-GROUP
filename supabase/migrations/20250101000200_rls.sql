-- =============================================================================
-- TAG Sales Intelligence — 03 Row Level Security
--
-- Two rules, applied to every table:
--   READ   — any active allowlisted user. There are no store-level restrictions
--            (§3): everyone who logs in sees everything.
--   WRITE  — admins only, with one deliberate exception: `events`, which
--            viewers may add and edit so marketing can tag dates themselves.
--
-- Nothing is readable by `anon`. A signed-in Supabase Auth user whose email is
-- not on the allowlist gets zero rows from every table.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Uniform tables: read = app user, write = admin
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
  admin_write_tables text[] := array[
    'brands','stores','categories','items','dayparts',
    'uploads','import_mappings','item_aliases',
    'sales_items','sales_hourly','sales_transactions',
    'item_costs','uoms','ingredients','ingredient_costs',
    'recipes','recipe_lines','event_types','app_users'
  ];
begin
  foreach t in array admin_write_tables loop
    execute format('alter table %I enable row level security', t);

    execute format('drop policy if exists %I on %I', t || '_read', t);
    execute format(
      'create policy %I on %I for select to authenticated using (is_app_user())',
      t || '_read', t);

    execute format('drop policy if exists %I on %I', t || '_insert', t);
    execute format(
      'create policy %I on %I for insert to authenticated with check (is_admin())',
      t || '_insert', t);

    execute format('drop policy if exists %I on %I', t || '_update', t);
    execute format(
      'create policy %I on %I for update to authenticated using (is_admin()) with check (is_admin())',
      t || '_update', t);

    execute format('drop policy if exists %I on %I', t || '_delete', t);
    execute format(
      'create policy %I on %I for delete to authenticated using (is_admin())',
      t || '_delete', t);
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- events — viewers may add and edit (§3). Deleting is also allowed: an event
-- typed by mistake is noise on every chart until it is removed, and audit_log
-- keeps the deleted row.
-- -----------------------------------------------------------------------------
alter table events enable row level security;

drop policy if exists events_read on events;
create policy events_read on events
  for select to authenticated using (is_app_user());

drop policy if exists events_insert on events;
create policy events_insert on events
  for insert to authenticated with check (is_app_user());

drop policy if exists events_update on events;
create policy events_update on events
  for update to authenticated using (is_app_user()) with check (is_app_user());

drop policy if exists events_delete on events;
create policy events_delete on events
  for delete to authenticated using (is_app_user());

-- -----------------------------------------------------------------------------
-- audit_log — readable by anyone signed in, written only by the security
-- definer trigger. No insert/update/delete policy exists, so no client can
-- forge or erase history.
-- -----------------------------------------------------------------------------
alter table audit_log enable row level security;

drop policy if exists audit_log_read on audit_log;
create policy audit_log_read on audit_log
  for select to authenticated using (is_app_user());

-- -----------------------------------------------------------------------------
-- Belt and braces: revoke the blanket grants Supabase hands to anon/authenticated
-- so a missing policy fails closed rather than open.
-- -----------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

alter default privileges in schema public revoke all on tables from anon;
