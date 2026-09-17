import { requireAdmin } from "@/lib/auth";
import { MasterDataTabs } from "../MasterDataTabs";
import { ComingSoon } from "@/components/ComingSoon";

export const metadata = { title: "Item Mapping" };

export default async function ItemMappingPage() {
  await requireAdmin();
  return (
    <>
      <MasterDataTabs />
      <ComingSoon
        title="Item Mapping"
        description="POS item names differ by brand and change over time. This queue links each raw name to a master item."
        phase={2}
        willInclude={[
          "Every unmapped POS name and code, newest first",
          "Link to an existing item, or create one with its category and brand",
          "Sales rows already stored against an unmapped name join in automatically once it is linked",
        ]}
      />
    </>
  );
}
