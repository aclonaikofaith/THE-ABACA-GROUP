import { ComingSoon } from "@/components/ComingSoon";

export const metadata = { title: "Operations" };

export default function OperationsPage() {
  return (
    <ComingSoon
      title="Operations Dashboard"
      description="Day-to-day trading detail: which stores, which hours, which items."
      phase={4}
      willInclude={[
        "Store × day sales heatmap, and a weekday × hour heatmap for transactions or sales",
        "Top items by quantity and daily items-sold counts per store",
        "A quick ingredient consumption summary",
      ]}
    />
  );
}
