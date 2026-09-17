import { PageHeader, Card, EmptyState } from "@/components/ui";

const PHASE_NAMES: Record<number, string> = {
  1: "Foundation",
  2: "Import pipeline",
  3: "Sales Explorer",
  4: "Dashboards",
  5: "Events",
  6: "Costing & Menu Engineering",
  7: "Recipes & Ingredient Consumption",
  8: "Polish",
};

/**
 * A page that exists in the navigation but is not built yet. Says which build
 * phase delivers it, so the nav never lies about what the system can do.
 */
export function ComingSoon({
  title,
  description,
  phase,
  willInclude,
}: {
  title: string;
  description: string;
  phase: number;
  willInclude: string[];
}) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <Card>
        <EmptyState
          title={`Arrives in Phase ${phase} — ${PHASE_NAMES[phase] ?? ""}`}
          description={
            <>
              <span className="block">This page is planned, not built yet.</span>
              <ul className="mt-3 space-y-1 text-left text-sm text-ink-muted">
                {willInclude.map((line) => (
                  <li key={line} className="flex gap-2">
                    <span aria-hidden className="text-ink-faint">
                      •
                    </span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </>
          }
        />
      </Card>
    </>
  );
}
