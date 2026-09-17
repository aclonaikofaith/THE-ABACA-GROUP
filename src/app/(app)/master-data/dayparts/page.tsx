import { createClient } from "@/lib/supabase/server";
import { Callout, Card, EmptyState, PageHeader, Table, Td, Th } from "@/components/ui";
import { ConfirmButton, FormDialogButton, type Field } from "@/components/ui/form";
import { MasterDataTabs } from "../MasterDataTabs";
import { deleteDaypart, saveDaypart } from "../actions";
import { formatHourRange } from "@/lib/format";
import type { Daypart } from "@/lib/types";

export const metadata = { title: "Dayparts" };

function daypartFields(daypart?: Daypart): Field[] {
  return [
    {
      kind: "text",
      name: "name",
      label: "Daypart name",
      required: true,
      placeholder: "e.g. Merienda",
      defaultValue: daypart?.name,
    },
    {
      kind: "number",
      name: "start_hour",
      label: "Start hour",
      required: true,
      help: "0–23. The hour the period begins, inclusive.",
      defaultValue: daypart?.start_hour,
      min: 0,
      max: 23,
      step: 1,
      width: "half",
    },
    {
      kind: "number",
      name: "end_hour",
      label: "End hour",
      required: true,
      help: "1–24, exclusive. 6 to 10 covers 06:00 up to 09:59.",
      defaultValue: daypart?.end_hour,
      min: 1,
      max: 24,
      step: 1,
      width: "half",
    },
    {
      kind: "number",
      name: "sort",
      label: "Sort order",
      defaultValue: daypart?.sort ?? 0,
      step: 1,
      width: "half",
    },
  ];
}

export default async function DaypartsPage() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("dayparts")
    .select("*")
    .order("sort")
    .order("start_hour");

  const dayparts = (data ?? []) as Daypart[];

  // Overlapping dayparts would double-count an hour in every daypart report.
  const coverage = new Map<number, string[]>();
  for (const d of dayparts) {
    for (let h = d.start_hour; h < d.end_hour; h++) {
      coverage.set(h % 24, [...(coverage.get(h % 24) ?? []), d.name]);
    }
  }
  const overlaps = [...coverage.entries()].filter(([, names]) => names.length > 1);
  const uncovered = Array.from({ length: 24 }, (_, h) => h).filter(
    (h) => !coverage.has(h),
  );

  return (
    <>
      <MasterDataTabs />
      <PageHeader
        title="Dayparts"
        description="Service periods used by the “morning only” style filters. Editable, because every brand trades slightly differently."
        actions={
          <FormDialogButton
            action={saveDaypart}
            fields={daypartFields()}
            title="Add daypart"
            triggerLabel="Add daypart"
            submitLabel="Add daypart"
          />
        }
      />

      <div className="space-y-4">
        <Callout tone="warning" title="These ranges are placeholders">
          <p>
            The seeded breakfast / lunch / merienda / dinner hours are a
            starting guess, not TAG&rsquo;s actual service periods. Confirm them
            and edit here — every daypart filter picks the change up
            immediately.
          </p>
          <p>
            Dayparts apply to hourly sales. They can only be applied to item
            data if the POS exports product mix <em>by hour</em>; where it does
            not, the Explorer says so rather than returning a misleading number.
          </p>
        </Callout>

        {overlaps.length > 0 ? (
          <Callout tone="negative" title="Overlapping hours">
            <p>
              {overlaps
                .map(([h, names]) => `${String(h).padStart(2, "0")}:00 (${names.join(", ")})`)
                .join("; ")}{" "}
              — an hour counted in two dayparts is counted twice.
            </p>
          </Callout>
        ) : null}

        <Card>
          {error ? (
            <EmptyState title="Could not load dayparts" description={error.message} />
          ) : dayparts.length === 0 ? (
            <EmptyState
              title="No dayparts defined"
              description="Without dayparts there is no “morning only” filter. Add at least the periods the team talks about."
            />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Daypart</Th>
                  <Th>Hours</Th>
                  <Th align="right">Length</Th>
                  <Th align="right">Sort</Th>
                  <Th align="right">
                    <span className="sr-only">Actions</span>
                  </Th>
                </tr>
              </thead>
              <tbody>
                {dayparts.map((d) => (
                  <tr key={d.id} className="hover:bg-paper-sunken/60">
                    <Td className="font-medium">{d.name}</Td>
                    <Td className="tabular text-ink-muted">
                      {formatHourRange(d.start_hour, d.end_hour)}
                    </Td>
                    <Td align="right">{d.end_hour - d.start_hour}h</Td>
                    <Td align="right" className="text-ink-muted">
                      {d.sort}
                    </Td>
                    <Td align="right">
                      <div className="flex items-center justify-end gap-2">
                        <FormDialogButton
                          action={saveDaypart}
                          fields={daypartFields(d)}
                          hidden={{ id: d.id }}
                          title={`Edit ${d.name}`}
                          triggerLabel="Edit"
                          submitLabel="Save changes"
                          variant="secondary"
                          triggerClassName="px-2 py-1 text-xs"
                        />
                        <ConfirmButton
                          action={deleteDaypart}
                          hidden={{ id: d.id }}
                          label="Delete"
                          confirmMessage={`Delete the ${d.name} daypart?`}
                        />
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>

        {uncovered.length > 0 && dayparts.length > 0 ? (
          <p className="text-xs text-ink-muted">
            Hours in no daypart:{" "}
            <span className="tabular">
              {uncovered.map((h) => `${String(h).padStart(2, "0")}:00`).join(", ")}
            </span>
            . Sales in those hours appear in totals but in no daypart breakdown.
          </p>
        ) : null}
      </div>
    </>
  );
}
