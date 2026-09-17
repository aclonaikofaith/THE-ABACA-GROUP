import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { Badge, Callout, Card, LinkButton, PageHeader } from "@/components/ui";
import { formatNumber } from "@/lib/format";

export const metadata = { title: "Dashboard" };

type SetupStep = {
  label: string;
  count: number;
  href: string;
  hint: string;
  adminOnly?: boolean;
};

export default async function DashboardPage() {
  const user = await requireUser();
  const supabase = await createClient();

  const countOf = async (table: string) => {
    const { count } = await supabase
      .from(table)
      .select("*", { count: "exact", head: true });
    return count ?? 0;
  };

  const [brands, stores, categories, items, dayparts, salesRows] = await Promise.all([
    countOf("brands"),
    countOf("stores"),
    countOf("categories"),
    countOf("items"),
    countOf("dayparts"),
    countOf("sales_items"),
  ]);

  const steps: SetupStep[] = [
    {
      label: "Brands",
      count: brands,
      href: "/master-data/brands",
      hint: "One per restaurant concept",
    },
    {
      label: "Stores",
      count: stores,
      href: "/master-data/stores",
      hint: "With opening dates where known",
    },
    {
      label: "Categories",
      count: categories,
      href: "/master-data/categories",
      hint: "Food > Breads, Beverages > Coffee",
    },
    {
      label: "Items",
      count: items,
      href: "/master-data/items",
      hint: "Or let the import create them",
    },
    {
      label: "Dayparts",
      count: dayparts,
      href: "/master-data/dayparts",
      hint: "Confirm the seeded hours",
    },
  ];

  const ready = brands > 0 && stores > 0;

  return (
    <>
      <PageHeader
        title={`Welcome${user.displayName ? `, ${user.displayName.split(" ")[0]}` : ""}`}
        description="Management dashboard. Sales KPIs, trend and event markers arrive in Phase 4, once sales data is loading."
      />

      <div className="space-y-6">
        {salesRows === 0 ? (
          <Callout tone="warning" title="No sales data loaded yet">
            <p>
              The database is set up and ready, but nothing has been imported.
              The upload wizard — column mapping, validation, duplicate
              handling and rollback — is built in Phase 2, after which
              January 2025 onward can be loaded month by month.
            </p>
          </Callout>
        ) : (
          <Callout tone="neutral" title="Sales data present">
            <p>
              {formatNumber(salesRows)} product-mix rows are loaded. Dashboards
              read from the summary layer built in Phase 4.
            </p>
          </Callout>
        )}

        <Card
          title="Setup progress"
          description="Phase 1 delivers the foundation: schema, access control and master data."
        >
          <ul className="divide-y divide-paper-line">
            {steps.map((step) => (
              <li
                key={step.label}
                className="flex items-center justify-between gap-4 px-5 py-3.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink">{step.label}</p>
                  <p className="text-xs text-ink-muted">{step.hint}</p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="tabular text-sm text-ink-muted">
                    {formatNumber(step.count)}
                  </span>
                  {step.count > 0 ? (
                    <Badge tone="positive">Done</Badge>
                  ) : (
                    <Badge tone="warning">Empty</Badge>
                  )}
                  {user.role === "admin" ? (
                    <LinkButton
                      href={step.href}
                      variant="secondary"
                      className="px-2 py-1 text-xs"
                    >
                      Open
                    </LinkButton>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </Card>

        {!ready && user.role === "admin" ? (
          <Callout title="Start here">
            <p>
              Add the group&rsquo;s brands, then each store under its brand.
              Everything else — items, sales, costing, recipes — hangs off those
              two.
            </p>
          </Callout>
        ) : null}

        <Card title="What arrives when">
          <ul className="divide-y divide-paper-line text-sm">
            {[
              ["Phase 2", "Uploads: product mix, then hourly and transactions, with rollback"],
              ["Phase 3", "Sales Explorer, global filters and CSV/XLSX export"],
              ["Phase 4", "Management and Operations dashboards on the summary layer"],
              ["Phase 5", "Events calendar and event-over-event comparison"],
              ["Phase 6", "Costing, COGS and the menu engineering matrix"],
              ["Phase 7", "Recipes and theoretical ingredient consumption"],
              ["Phase 8", "Data coverage grid, saved views, mobile pass, deployment"],
            ].map(([phase, what]) => (
              <li key={phase} className="flex gap-4 px-5 py-3">
                <span className="w-16 shrink-0 text-xs font-medium uppercase tracking-wide text-ink-faint">
                  {phase}
                </span>
                <span className="text-ink-muted">{what}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
