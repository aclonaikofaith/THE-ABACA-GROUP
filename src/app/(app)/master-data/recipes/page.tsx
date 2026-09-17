import { requireAdmin } from "@/lib/auth";
import { MasterDataTabs } from "../MasterDataTabs";
import { ComingSoon } from "@/components/ComingSoon";

export const metadata = { title: "Recipes" };

export default async function RecipesPage() {
  await requireAdmin();
  return (
    <>
      <MasterDataTabs />
      <ComingSoon
        title="Recipes"
        description="What each menu item is made of, versioned so past sales use the recipe that was in force at the time."
        phase={7}
        willInclude={[
          "Recipe editor with ingredient lines, quantity, UOM and waste %",
          "Sub-recipes for prep items and sauces, exploded recursively",
          "Versions with effective-from and effective-to dates; no two versions may overlap",
        ]}
      />
    </>
  );
}
