# Database sizing and hosting tier

**Status:** first pass, built on measured storage and *assumed* volumes.
**Written:** September 2026 · **Revisit:** as soon as the first real POS export lands.

---

## 1. How these numbers were produced

Per-row storage was **measured, not estimated**. The Phase 1 schema was created
on PostgreSQL 16 and loaded with a synthetic month (12 stores × 31 days), then
vacuumed and analysed. `pg_total_relation_size` gives heap *and* index bytes:

| Table | Rows loaded | Heap | Indexes | Total | **Bytes/row** |
|---|---:|---:|---:|---:|---:|
| `sales_items` (product mix) | 93,000 | 13 MB | 23 MB | 35 MB | **396** |
| `sales_transactions` | 81,840 | 11 MB | 10 MB | 21 MB | **273** |
| `sales_hourly` | 5,952 | 672 kB | 688 kB | 1.4 MB | **239** |

Reproduce it any time with `supabase/tests/schema_test.sql` plus the sizing
block in the README.

Two things stand out immediately:

- **Indexes cost more than the data** on `sales_items` — 23 MB of index against
  13 MB of rows. That is the price of the three indexes §5 requires, and it is
  the right trade: they are what keeps a 12-month Explorer query inside the
  3-second budget. It is also the first lever to pull if space gets tight.
- Master data, costing, recipes, events and the summary layer are **rounding
  errors** next to the three sales tables. A month of `mv_item_monthly` at
  12 stores × 250 items is about 3,000 rows — under 2 MB for three years.

## 2. What is assumed (⚠ unconfirmed)

Nothing below has been checked against a real file. **These are the numbers to
correct first** — §11 of the build spec asks for the store list and sample
exports, and both feed straight into this table.

| Assumption | Value used | Why it matters |
|---|---|---|
| Number of stores | 8 / 12 / 18 | Multiplies everything linearly |
| Distinct items sold per store per day | 150 / 250 / 350 | Drives product-mix rows, the largest table |
| Transactions per store per day | 160 / 220 / 300 | Drives the transaction table |
| Trading hours per day | 16 | Drives hourly rows (negligible either way) |
| Days per month | 30.44 | — |
| Product mix exported **by hour** | **No** | See §5 — this is the big one |

## 3. Projection

Monthly growth, by scenario:

| Scenario | Product mix | Hourly | Transactions | **Total/month** |
|---|---:|---:|---:|---:|
| Low — 8 stores, 150 items, 160 txns | 13.8 MB | 0.9 MB | 10.1 MB | **24.8 MB** |
| **Base — 12 stores, 250 items, 220 txns** | 34.5 MB | 1.3 MB | 20.9 MB | **56.7 MB** |
| High — 18 stores, 350 items, 300 txns | 72.4 MB | 2.0 MB | 42.8 MB | **117.2 MB** |

Cumulative database size:

| Scenario | 21 months (Jan 2025 → Sep 2026) | 1 year | 3 years |
|---|---:|---:|---:|
| Low | 0.51 GB | 0.29 GB | 0.87 GB |
| **Base** | **1.16 GB** | **0.66 GB** | **1.99 GB** |
| High | 2.40 GB | 1.37 GB | 4.12 GB |

Without transaction-level data (product mix + hourly only):

| Scenario | 21 months | 1 year | 3 years |
|---|---:|---:|---:|
| Low | 0.30 GB | 0.17 GB | 0.52 GB |
| **Base** | **0.73 GB** | **0.42 GB** | **1.26 GB** |
| High | 1.53 GB | 0.87 GB | 2.62 GB |

Add roughly 20–30% headroom for WAL, bloat between vacuums, and the summary
layer. Base case at three years: call it **2.5 GB**.

## 4. Recommendation

### Supabase: **Pro, from day one**

Two independent reasons, either one sufficient:

1. **The free tier cannot hold the backlog.** Free includes **500 MB** of
   database. Loading January 2025 to today fills that in the low scenario and
   overflows it by more than 2× in the base case. There is no configuration of
   this system where the free tier holds the data TAG already has.
2. **Free projects pause after about a week of inactivity.** A tool that
   management opens monthly would be asleep most of the time, and Aiko would
   be un-pausing it before every upload.

Pro is **$25/month per project** and includes **8 GB of disk**, with additional
storage at **$0.125/GB/month**. The base-case three-year projection (~2.5 GB)
sits comfortably inside the included 8 GB, so the expected bill stays at the
$25 base for the foreseeable life of the system. Even the high scenario with
hourly product mix (§5) only reaches ~8 GB — the point at which overage starts,
and then at pennies per GB.

### Vercel: **Pro**

Vercel's Hobby plan is **personal, non-commercial use only**, and Vercel
defines commercial usage broadly enough that an internal company tool — built
by a paid employee, used to run the business — is squarely inside it. Accounts
do get paused for it. Pro is **$20/month** for the first seat.

**Expected run rate: about $45/month.** Confirm both figures at
[supabase.com/pricing](https://supabase.com/pricing) and
[vercel.com/pricing](https://vercel.com/pricing) before committing — plan
limits move, and these were read in September 2026.

## 5. The one question that changes this answer

**Can the POS export product mix by hour?** (§11)

It is the difference between "a filter that works" and "a filter the UI has to
refuse", and it is also by far the largest variable in this document. An item
that sells across ~6 distinct hours a day produces 6 rows where it used to
produce 1:

| | Product mix/month | 3-year total, all grains |
|---|---:|---:|
| Day-level (assumed) | 34.5 MB | 1.99 GB |
| **By hour** | **206.9 MB** | **8.06 GB** |

That is a 4× increase, and it lands right on the edge of Pro's included 8 GB —
roughly **$0–5/month** of overage at three years, still not a reason to avoid
it if the data is available. The capability is worth far more than the storage.

If hourly product mix turns out to be available, the sensible shape is:

- Store hourly product mix for the **current and previous year**, where daypart
  questions actually get asked.
- Roll older months down to day level, which the `hour IS NULL` grain already
  supports — the unique key treats "no hour" as a real value, so both grains
  coexist in one table without ambiguity.

## 6. If space ever does get tight

In rough order of what to reach for first:

1. **Archive transaction-level rows.** They are ~37% of the volume and the
   least-queried grain: the dashboards and Explorer run on product mix and
   hourly. Export completed years to CSV in Supabase Storage (cheaper per GB
   than database disk) and delete the rows. `sales_transactions` carries
   `upload_id`, so a re-import restores them exactly.
2. **Don't load transactions at all.** Average check and spend-per-head come
   from `sales_hourly` (`net_sales ÷ txn_count`, `÷ guest_count`). Transaction
   rows are only needed for order-type and payment-type splits, and per-receipt
   detail. If nobody asks for those, skip the grain — it is a third of the data.
3. **Drop one `sales_items` index.** `(store_id, business_date, item_alias_id)`
   substantially overlaps `(business_date, store_id)`. Measure first: a slow
   Explorer is a worse outcome than a larger bill.
4. **Roll old months into the summary layer only.** `mv_item_monthly` keeps
   month × store × item totals in ~2% of the space. This loses day-level detail
   for those months permanently, so it is genuinely the last resort — and the
   raw files should be kept in Storage before doing it.

**Buy the storage before degrading the data.** At $0.125/GB/month, every
GB of raw history costs about $1.50 a year. The whole point of this system is
that the detail is there when someone asks.
