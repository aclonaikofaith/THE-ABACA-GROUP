import { requireAdmin } from "@/lib/auth";
import { MasterDataTabs } from "../MasterDataTabs";
import { ComingSoon } from "@/components/ComingSoon";

export const metadata = { title: "Ingredients" };

export default async function IngredientsMasterPage() {
  await requireAdmin();
  return (
    <>
      <MasterDataTabs />
      <ComingSoon
        title="Ingredients"
        description="The ingredient master and its base units, plus optional monthly ingredient costs."
        phase={7}
        willInclude={[
          "Code, name, category and base UOM per ingredient",
          "Unit conversions (kg → g, L → ml) maintained alongside",
          "Optional monthly cost per base UOM, used to price theoretical consumption",
        ]}
      />
    </>
  );
}
