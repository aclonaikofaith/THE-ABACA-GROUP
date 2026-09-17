import { createClient } from "@/lib/supabase/server";
import { Badge, Card, EmptyState, PageHeader, Table, Td, Th } from "@/components/ui";
import { ConfirmButton, FormDialogButton, type Field } from "@/components/ui/form";
import { MasterDataTabs } from "../MasterDataTabs";
import { deleteBrand, saveBrand } from "../actions";
import type { Brand } from "@/lib/types";

export const metadata = { title: "Brands" };

function brandFields(brand?: Brand): Field[] {
  return [
    {
      kind: "text",
      name: "name",
      label: "Brand name",
      required: true,
      placeholder: "e.g. Abaca Baking Company",
      defaultValue: brand?.name,
    },
    {
      kind: "text",
      name: "cuisine",
      label: "Cuisine",
      placeholder: "e.g. Bakery & café",
      defaultValue: brand?.cuisine,
      width: "half",
    },
    {
      kind: "checkbox",
      name: "active",
      label: "Active",
      help: "Inactive brands stay in historical reports but are hidden from new entry.",
      defaultChecked: brand ? brand.active : true,
      width: "half",
    },
  ];
}

export default async function BrandsPage() {
  const supabase = await createClient();
  const { data: brands, error } = await supabase
    .from("brands")
    .select("*")
    .order("name");

  const { data: storeCounts } = await supabase.from("stores").select("brand_id");
  const countByBrand = new Map<string, number>();
  for (const s of storeCounts ?? []) {
    countByBrand.set(s.brand_id, (countByBrand.get(s.brand_id) ?? 0) + 1);
  }

  return (
    <>
      <MasterDataTabs />
      <PageHeader
        title="Brands"
        description="Each restaurant concept in the group. Stores, items and costing all hang off a brand."
        actions={
          <FormDialogButton
            action={saveBrand}
            fields={brandFields()}
            title="Add brand"
            triggerLabel="Add brand"
            submitLabel="Add brand"
          />
        }
      />

      <Card>
        {error ? (
          <EmptyState
            title="Could not load brands"
            description={error.message}
          />
        ) : !brands || brands.length === 0 ? (
          <EmptyState
            title="No brands yet"
            description="Add the group's restaurant concepts first — every store, item and sales row is filed under a brand."
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Brand</Th>
                <Th>Cuisine</Th>
                <Th align="right">Stores</Th>
                <Th>Status</Th>
                <Th align="right">
                  <span className="sr-only">Actions</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {(brands as Brand[]).map((brand) => (
                <tr key={brand.id} className="hover:bg-paper-sunken/60">
                  <Td className="font-medium">{brand.name}</Td>
                  <Td className="text-ink-muted">{brand.cuisine ?? "—"}</Td>
                  <Td align="right">{countByBrand.get(brand.id) ?? 0}</Td>
                  <Td>
                    <Badge tone={brand.active ? "positive" : "neutral"}>
                      {brand.active ? "Active" : "Inactive"}
                    </Badge>
                  </Td>
                  <Td align="right">
                    <div className="flex items-center justify-end gap-2">
                      <FormDialogButton
                        action={saveBrand}
                        fields={brandFields(brand)}
                        hidden={{ id: brand.id }}
                        title={`Edit ${brand.name}`}
                        triggerLabel="Edit"
                        submitLabel="Save changes"
                        variant="secondary"
                        triggerClassName="px-2 py-1 text-xs"
                      />
                      <ConfirmButton
                        action={deleteBrand}
                        hidden={{ id: brand.id }}
                        label="Delete"
                        confirmMessage={`Delete ${brand.name}? This is only possible while no stores, items or sales reference it.`}
                      />
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
