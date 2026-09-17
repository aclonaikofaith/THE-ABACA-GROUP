import { ComingSoon } from "@/components/ComingSoon";

export const metadata = { title: "Sales Explorer" };

export default function ExplorerPage() {
  return (
    <ComingSoon
      title="Sales Explorer"
      description="Self-serve extracts, so nobody has to ask Operations to re-cut the data."
      phase={3}
      willInclude={[
        "Pivot table: choose rows (date, week, month, brand, store, category, item, hour, daypart), optional columns, and values",
        "Quantity or amount, gross, discount, net, COGS and % share",
        "Export to CSV or XLSX with the applied filters written into the file header",
        "Save a view by name (“Beverages – morning – all stores”) and share it by link",
      ]}
    />
  );
}
