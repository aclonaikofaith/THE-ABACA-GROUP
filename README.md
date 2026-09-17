# TAG Sales Intelligence

Sales, costing and menu intelligence for **The Abaca Group** — one place for
every POS export since January 2025, so that a question like *"breads only,
mornings, Crossroads, February versus last February"* is a filter rather than a
request to Operations.

> **Build status: Phase 1 of 8 complete.** The foundation is in place —
> database, access control, master data. No sales data can be loaded yet; the
> import pipeline is Phase 2. See [Build phases](#build-phases).

---

## Contents

- [What is built](#what-is-built)
- [Stack](#stack)
- [Setup](#setup)
- [Environment variables](#environment-variables)
- [Database migrations](#database-migrations)
- [Bootstrapping the first admin](#bootstrapping-the-first-admin)
- [Running the tests](#running-the-tests)
- [Day-to-day: adding a brand or store](#day-to-day-adding-a-brand-or-store)
- [Day-to-day: the monthly upload routine](#day-to-day-the-monthly-upload-routine)
- [Backup and export](#backup-and-export)
- [Deployment](#deployment)
- [How access control works](#how-access-control-works)
- [Project layout](#project-layout)
- [Build phases](#build-phases)

---

## What is built

**Phase 1 — Foundation**

- Full Postgres schema for every phase: master data, the three sales grains,
  costing, units, ingredients, recipes, events, uploads and audit.
- Row Level Security on **every** table, with a login allowlist.
- Supabase Auth — password or emailed sign-in link — restricted to allowlisted
  emails.
- App shell: sidebar, responsive layout, user menu.
- Master data CRUD: brands, stores, categories (tree), items (search, filter,
  pagination) and dayparts.
- User management: invite, promote, revoke.
- A measured [sizing estimate and hosting recommendation](docs/SIZING.md).
- 33 schema and RLS tests.

**Not built yet.** Uploads, Explorer, dashboards, events, costing, menu
engineering and ingredient consumption all exist in the navigation and say
which phase delivers them. Nothing in the UI claims a capability the system
does not have.

Before Phase 2 starts, please read
[`docs/OPEN-QUESTIONS.md`](docs/OPEN-QUESTIONS.md) — the sample POS files are a
hard blocker.

## Stack

| Layer | Choice |
|---|---|
| Frontend + API | Next.js 15 (App Router, TypeScript), on Vercel |
| Database + Auth | Supabase (Postgres + Supabase Auth) |
| Styling | Tailwind CSS |
| Charts | Recharts *(added in Phase 4)* |
| File parsing | SheetJS + Papaparse, in a Web Worker *(added in Phase 2)* |
| Timezone / currency | `Asia/Manila`, PHP (₱) |

Business dates are stored as Postgres `date`, never `timestamptz`. A sale on
1 January 2025 must not drift into December because a server runs in UTC. All
display formatting goes through `src/lib/format.ts`.

Heavy aggregation belongs in SQL — Postgres functions, views, and the summary
layer — never in the browser. Phase 1 has no aggregation to speak of; the rule
starts biting in Phase 3.

## Setup

Requires **Node 20+** and a Supabase project.

```bash
git clone https://github.com/aclonaikofaith/THE-ABACA-GROUP.git
cd THE-ABACA-GROUP
npm install
cp .env.example .env.local     # then fill it in — see below
npm run dev                    # http://localhost:3000
```

You will not get past the login page until the migrations are applied and your
email is on the allowlist. Both are below.

## Environment variables

Copy `.env.example` to `.env.local`. Values come from the Supabase dashboard
under **Project Settings → API**.

| Variable | Where it runs | What it is |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | browser + server | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | browser + server | Anon key. Safe to expose — RLS is what protects the data |
| `SUPABASE_SERVICE_ROLE_KEY` | **server only** | Bypasses RLS entirely. Used solely to send user invitations |
| `NEXT_PUBLIC_SITE_URL` | server | Absolute URL of the deployment, for sign-in link redirects |

> **The service role key bypasses every security policy in this system.** Never
> prefix it with `NEXT_PUBLIC_`, never import it into a client component, never
> commit it. On Vercel, add it under Settings → Environment Variables. If it is
> absent the app still works — invitations simply cannot be emailed, and the
> Users page says so.

`.env.local` is gitignored. Nothing else in this repository should ever contain
a key.

## Database migrations

Migrations live in `supabase/migrations/`, numbered and applied in order:

| File | Contents |
|---|---|
| `…000000_core.sql` | Extensions, enums, allowlist, identity helpers, audit plumbing, master data |
| `…000100_sales.sql` | Uploads, item aliases, the three sales grains, costing, units, ingredients, recipes, events |
| `…000200_rls.sql` | Row Level Security on every table |
| `…000300_seed_reference.sql` | Units, event types, placeholder dayparts |

**With the Supabase CLI** (recommended):

```bash
npm i -g supabase
supabase login
supabase link --project-ref <your-project-ref>

supabase db push                  # apply pending migrations
supabase migration list           # what is applied where
supabase db diff -f <name>        # capture dashboard changes as a new migration
```

**Without the CLI:** paste each file, in filename order, into the Supabase SQL
editor. They are idempotent (`if not exists`, `on conflict do nothing`), so
re-running one is safe.

### Adding a migration

Create a new file — never edit an applied one, or environments drift:

```bash
supabase migration new add_whatever    # creates a timestamped file
```

## Bootstrapping the first admin

A circle to break: only admins may write to `app_users`, and at first there are
none. The Supabase SQL editor runs as the service role, which is outside RLS.

Run this **once**, before your first login attempt:

```sql
insert into app_users (email, display_name, role, active)
values (lower('you@theabacagroup.com'), 'Your Name', 'admin', true)
on conflict (email) do update set role = 'admin', active = true;
```

Then create the auth account itself — Supabase dashboard → **Authentication →
Users → Add user**, or just use **Email link** on the login page.

After that, add everyone else from the **Users** page in the app; it emails
invitations automatically. `supabase/seed_admin.sql.example` is a copy of the
snippet above.

The database refuses to leave itself without an active admin: a trigger rejects
any change that would demote or remove the last one.

## Running the tests

`supabase/tests/schema_test.sql` covers the identity helpers, read and write
policies for all three user kinds, the events exception, the audit trail, the
last-admin guard, the sales grain (including that `hour IS NULL` is a real key
value), upload rollback, unmapped items, costing shape, recipe version overlap,
event scope, and unit conversions.

It runs inside a transaction and rolls back, so it is safe against any database
with the migrations applied:

```bash
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f supabase/tests/schema_test.sql
```

Every check prints `ok`; a failure raises and stops the run.

Application checks:

```bash
npm run typecheck
npm run lint
npm run build
```

## Day-to-day: adding a brand or store

**Brand** — Master Data → Brands → *Add brand*. Name and cuisine. Everything
else in the system hangs off a brand, so this comes first.

**Store** — Master Data → Stores → *Add store*:

- **Brand** — which concept it trades under.
- **Store code** — *the code the POS export writes*, if it has one. Import
  matches on code first, then on name. Getting this right now saves manual
  mapping every month.
- **Opening date** — drives same-store growth. A store that opened mid-period
  is flagged rather than silently dragging the comparison down.
- **Closing date** — set this to retire a store. Do not delete it: deleting
  would take its sales history with it, and the database will refuse anyway.

To stop using a brand or store without losing history, untick **Active** or set
a closing date. Delete is only possible while nothing references the record.

## Day-to-day: the monthly upload routine

> Phase 2 builds this. Written here so the shape is agreed in advance.

1. **Export from the POS back office** — product mix, sales per hour, sales per
   transaction, for the closed month.
2. **Uploads → choose the file type**, drop the file in. It is parsed in the
   browser, in a Web Worker, so large files do not freeze the page.
3. **Check the column mapping.** Remembered per file type and brand, so after
   the first month this is one click.
4. **Read the validation preview** — row count, date range, stores detected,
   bad rows (downloadable), unmapped item names, unmapped stores.
5. **If data already exists for that store and date range**, the overlap is
   shown and must be **Replaced** deliberately. Nothing is ever double-counted
   silently.
6. **Clear the Item Mapping queue** — Master Data → Item Mapping. New POS names
   are linked to master items. Rows already loaded against an unmapped name
   join in automatically once the alias is mapped; nothing is lost in the
   meantime.
7. **Upload the month's costing** — Master Data → Costing.
8. **Spot-check** one store's monthly total in the Explorer against the POS
   back office before telling anyone the month is ready.

Wrong file, wrong month, wrong brand? **Uploads → history → Roll back.** Every
row carries its `upload_id`, so a rollback removes exactly what that upload
added and nothing else.

## Backup and export

**Supabase takes daily backups on Pro** (Project Settings → Database → Backups),
retained 7 days. That covers infrastructure failure. It does not cover *"we
replaced March with the wrong file six weeks ago"* — that is what upload
rollback and the audit trail are for.

**Keep the raw POS files.** They are the system of record. The database is a
convenient index over them, and a re-import reproduces it exactly.

Take your own copy before anything risky — a schema migration, a bulk edit, a
large re-import:

```bash
# Whole database, restorable
supabase db dump -f backup-$(date +%Y%m%d).sql

# Data only — the useful one for moving between projects
supabase db dump --data-only -f data-$(date +%Y%m%d).sql
```

Any table can be exported to CSV from the Supabase dashboard (Table Editor →
**Export**). From Phase 3, any filtered view in the app exports to CSV or XLSX
with the applied filters written into the file header, so an exported extract
says how it was produced.

**Suggested rhythm:** `supabase db dump` after each month's upload is accepted,
kept alongside that month's raw POS files.

## Deployment

1. Import the repository on Vercel. Framework preset: Next.js. No build
   settings to change.
2. Add all four environment variables (Production *and* Preview).
3. Set `NEXT_PUBLIC_SITE_URL` to the production URL.
4. In Supabase → **Authentication → URL Configuration**, set the Site URL and
   add `https://<your-domain>/auth/callback` to Redirect URLs. Sign-in links
   fail silently without this.
5. Apply migrations against the production project (`supabase db push`).
6. Bootstrap the first admin, then invite everyone else from the Users page.

### Plan requirements

**Vercel Pro, not Hobby.** Hobby is personal, non-commercial use only, and
Vercel defines commercial usage broadly enough to cover an internal company
tool. Accounts do get paused for it. Pro is $20/month for the first seat.

**Supabase Pro, not Free.** The free tier includes 500 MB of database — less
than the January 2025 backlog alone — and pauses projects after about a week of
inactivity, which is exactly the usage pattern of a monthly reporting tool. Pro
is $25/month per project and includes 8 GB, comfortably more than the three-year
projection.

Expected run rate: **about $45/month.** Full working in
[`docs/SIZING.md`](docs/SIZING.md). Confirm current pricing before committing —
these figures were read in September 2026.

## How access control works

Three layers, each of which would be sufficient on its own for most of the job:

1. **Middleware** refreshes the session cookie and bounces anonymous requests
   to `/login`. It deliberately does *not* check the allowlist — that would
   cost a database round trip on every navigation.
2. **The app shell** (`src/app/(app)/layout.tsx`) calls `requireUser()` once per
   page render. Signed in but not allowlisted, or deactivated, lands back at the
   login page with an explanation rather than an empty app.
3. **Row Level Security** is the one that actually matters. Every table has it
   enabled. Reads require an active row in `app_users`; writes require
   `role = 'admin'`. The one deliberate exception is `events`, which any
   allowlisted user may add and edit — marketing tags the calendar, not
   Operations.

`anon` is revoked from everything, so a missing policy fails closed.

Roles govern **editing only**. Everyone who signs in sees all data for all
stores — there are no store-level restrictions, by design (§3 of the spec).

## Project layout

```
src/
  app/
    (app)/                 pages behind the allowlist
      dashboard/           management dashboard (Phase 1: setup status)
      master-data/         brands, stores, categories, items, dayparts
      users/               allowlist and roles
      …                    placeholders naming the phase that delivers them
    login/                 sign-in, allowlist enforcement
    auth/callback/         magic-link code exchange
  components/
    ui/                    design primitives; ui/form.tsx is client-side
    Sidebar.tsx TopBar.tsx
  lib/
    supabase/              browser, server, admin and middleware clients
    auth.ts                getAuthState / requireUser / requireAdmin
    format.ts              ₱, Asia/Manila, business-date formatting
    actions.ts             server-action helpers, DB error translation
supabase/
  migrations/              numbered, applied in order
  tests/schema_test.sql    schema and RLS tests
docs/
  SIZING.md                measured sizing and hosting recommendation
  OPEN-QUESTIONS.md        what is needed from Aiko, and what it blocks
```

Two static HTML files at the repository root (`index.html`,
`conference-room-booking (3).html`) predate this project and are unrelated to
it. Next.js ignores them.

## Build phases

Each phase stops for testing before the next begins.

| | Phase | Test |
|---|---|---|
| ✅ | **1. Foundation** — schema, RLS, auth, layout, master data, sizing | Log in, add a brand, store and item |
| ⬜ | **2. Import pipeline** — wizard, mapping, validation, replace, item mapping, rollback | Upload Jan 2025, re-upload it (no double count), roll it back |
| ⬜ | **3. Sales Explorer** — global filters, pivot, export | Reproduce 3 past manual extracts and match the totals |
| ⬜ | **4. Dashboards** — management and operations, on the summary layer | Dashboard totals match the Explorer |
| ⬜ | **5. Events** — calendar and event compare | Tag Valentine's 2025, compare with 2026 |
| ⬜ | **6. Costing** — COGS, food cost %, menu engineering matrix | Match one month against the existing manual workbook |
| ⬜ | **7. Recipes** — ingredient consumption | Hand-calculate one ingredient for one store-week and match |
| ⬜ | **8. Polish** — coverage grid, saved views, mobile, deployment | — |
