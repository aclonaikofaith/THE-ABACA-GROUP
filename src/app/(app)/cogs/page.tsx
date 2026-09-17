import { ComingSoon } from "@/components/ComingSoon";

export const metadata = { title: "COGS & Margin" };

export default function CogsPage() {
  return (
    <ComingSoon
      title="COGS & Margin"
      description="Theoretical cost of goods against net sales, by month, brand, store and category."
      phase={6}
      willInclude={[
        "Food cost % trend from monthly item costing",
        "Store-specific costs used where they exist, group cost otherwise",
        "Items flagged where the cost is missing, or carried forward from an earlier month",
      ]}
    />
  );
}
