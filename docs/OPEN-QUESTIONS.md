# Open questions for Aiko

These are the items §11 of the build spec asks to confirm. Phase 1 did not need
answers to any of them — the foundation is deliberately built so that all of
these are *data*, not code. But **Phase 2 cannot start without the sample
files**, and several answers change how later phases are built.

Ordered by how much they block.

---

## Blocking Phase 2 (import pipeline)

### 1. Sample files — one of each type, one per brand if the formats differ ⛔

This is the hard blocker. §4.1 of the spec says it plainly: *do not guess the
layouts*. Column names, header rows, merged cells, date formats, whether totals
rows are embedded in the data, whether amounts carry thousands separators or
currency symbols — all of it differs by POS back office, and all of it has to
be read from a real file rather than assumed.

What would help most: **one real export per file type, unedited**, including
the messy ones. A file with a subtotal row in the middle or a store name
spelled two different ways is more useful than a clean one.

- [ ] Product mix
- [ ] Sales per hour
- [ ] Sales per transaction
- [ ] Monthly costing
- [ ] Recipes
- [ ] Ingredient master / costs (if one exists)

### 2. Can the POS export product mix **by hour**?

This decides whether "breads, morning only" is answerable at item level.

- **If yes:** the schema already supports it — `sales_items.hour` is nullable
  and the unique key treats "no hour" as a real value, so hourly and day-level
  rows coexist. It roughly quadruples storage (see `SIZING.md` §5), which is
  affordable.
- **If no:** the daypart filter applies to hourly sales only. The Explorer will
  say so explicitly rather than returning a number that looks right and is not.

### 3. Which figure is "net sales"?

Specifically: are POS amounts **VAT-inclusive**, and is net sales after
discounts, after VAT, after service charge — or some combination? Every KPI,
food cost % and menu-engineering contribution margin in the system inherits
this definition, so it needs to be the same one the existing manual workbooks
use, or the Phase 3 and Phase 6 reconciliation tests will fail for a reason
that has nothing to do with the code.

If there are several candidate columns in the export, the answer is probably
"whichever one the current Google Sheet totals" — a sample of that sheet
alongside the raw file settles it.

### 4. The list of brands and stores, with opening dates

Needed for master data, and opening dates specifically drive the same-store
growth table (stores open in both periods, with mid-period openings flagged).
A store code that matches what the POS export writes is ideal — the importer
matches on code first, then on name.

---

## Blocking Phase 6 (costing and menu engineering)

### 5. Is costing group-wide or per store? Does it include selling price?

The schema supports both: `item_costs.store_id` is nullable, and a
store-specific row wins over the group row for the same month. Selling price is
optional but useful — where it is absent, contribution margin falls back to the
average selling price implied by the sales data (`net ÷ qty`).

### 6. One month's existing menu engineering workbook

Phase 6's test is "match one month's menu matrix against the existing manual
workbook". Having that workbook in advance means building to match it, rather
than building and then discovering a definitional difference.

---

## Blocking Phase 7 (recipes and ingredient consumption)

### 7. Current recipe format

Excel? One sheet per item, or one long list? Are sub-recipes (sauces, prep
items, doughs) written out separately and referenced, or expanded inline in
each recipe? The schema handles both — `recipe_lines.sub_recipe_id` supports
recursive explosion — but the parser needs to know which shape it is reading.

Also: **are yields and waste percentages recorded**, and if so, is waste applied
to the ingredient quantity or to the finished yield? These compound, so getting
the convention right matters more than it looks.

### 8. Are ingredient costs tracked, and how often?

Optional. Without them, ingredient consumption reports quantities in base units
only. With them, it also reports theoretical cost.

---

## Not blocking, but wanted early

### 9. TAG's actual daypart definitions

Placeholder ranges are seeded (Breakfast 06–10, Lunch 10–14, Merienda 14–17,
Dinner 17–22, Late 22–24) and flagged as guesses on the Dayparts page. They are
editable by any admin and every filter picks up changes immediately, so this
can be corrected at any point — but the sooner it is right, the sooner the
numbers on screen match the way the team already talks about the day.

### 10. Who gets an account, and who should be an admin?

Admin can upload data, edit master data, costing and recipes, roll back
uploads, and manage users. Viewer can do everything else, *including adding and
editing events* — marketing should be a viewer, not an admin.

Everyone signed in sees all data for all stores; there are no store-level
restrictions. Worth confirming that is what is wanted before the first
invitations go out.

### 11. Where should the app live?

- A Vercel account for deployment (Pro — Hobby is non-commercial only).
- A Supabase project (Pro — the free tier cannot hold the backlog, and pauses
  after about a week of inactivity).

Both are covered in `SIZING.md` §4. Expected run rate is about $45/month.
