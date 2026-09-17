import { requireAdmin } from "@/lib/auth";
import { MasterDataTabs } from "../MasterDataTabs";
import { ComingSoon } from "@/components/ComingSoon";

export const metadata = { title: "Costing" };

export default async function CostingPage() {
  await requireAdmin();
  return (
    <>
      <MasterDataTabs />
      <ComingSoon
        title="Costing"
        description="Monthly unit cost and selling price per item, group-wide or per store."
        phase={6}
        willInclude={[
          "Upload a costing file, or edit costs directly in a grid",
          "A store-specific cost overrides the group cost for that month",
          "Months with no cost fall back to the latest earlier month and are flagged as estimated",
        ]}
      />
    </>
  );
}
