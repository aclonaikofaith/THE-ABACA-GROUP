import { requireAdmin } from "@/lib/auth";
import { ComingSoon } from "@/components/ComingSoon";

export const metadata = { title: "Uploads" };

export default async function UploadsPage() {
  await requireAdmin();

  return (
    <ComingSoon
      title="Uploads"
      description="Monthly POS exports, costing and recipes — parsed in the browser, inserted in batches."
      phase={2}
      willInclude={[
        "Pick a file type, drop in .xlsx or .csv, and map the columns (mappings are remembered per file type and brand)",
        "Validation preview: row count, date range, stores detected, and every bad row downloadable",
        "Overlapping data is shown and must be replaced deliberately — never double-counted silently",
        "Upload history with one-click rollback",
      ]}
    />
  );
}
