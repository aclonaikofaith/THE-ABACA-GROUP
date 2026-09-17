import { ComingSoon } from "@/components/ComingSoon";

export const metadata = { title: "Menu Engineering" };

export default function MenuEngineeringPage() {
  return (
    <ComingSoon
      title="Menu Engineering"
      description="Kasavana–Smith matrix by brand and period, built from sales and monthly costing."
      phase={6}
      willInclude={[
        "Star / Plowhorse / Puzzle / Dog scatter with item labels",
        "Menu mix %, contribution margin and total CM per item, with export",
        "A BCG-style view of sales growth against period-over-period share",
      ]}
    />
  );
}
