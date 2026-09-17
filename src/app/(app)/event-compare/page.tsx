import { ComingSoon } from "@/components/ComingSoon";

export const metadata = { title: "Event Compare" };

export default function EventComparePage() {
  return (
    <ComingSoon
      title="Event Compare"
      description="Plan this year's event from last year's numbers."
      phase={5}
      willInclude={[
        "Pick an event and compare its window against the same window in another year",
        "Adjustable lead-in and lead-out days around the event",
        "Overlaid trend lines, KPI deltas, and top items during the event against a normal baseline week",
      ]}
    />
  );
}
