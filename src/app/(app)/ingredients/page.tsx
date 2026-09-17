import { ComingSoon } from "@/components/ComingSoon";

export const metadata = { title: "Ingredient Consumption" };

export default function IngredientsPage() {
  return (
    <ComingSoon
      title="Ingredient Consumption"
      description="Theoretical usage, derived from items sold and the recipe in force on each day."
      phase={7}
      willInclude={[
        "Total quantity in base UOM per ingredient, with theoretical cost where ingredient costs exist",
        "Breakdown by store and by day, week or month, with export",
        "Drill-down into which menu items drove each ingredient's usage",
        "Menu items with no recipe listed separately, never dropped silently",
      ]}
    />
  );
}
