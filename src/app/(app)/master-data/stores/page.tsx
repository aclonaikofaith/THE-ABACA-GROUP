import { createClient } from "@/lib/supabase/server";
import {
  Badge,
  Card,
  EmptyState,
  LinkButton,
  PageHeader,
  Table,
  Td,
  Th,
} from "@/components/ui";
import { ConfirmButton, FormDialogButton, type Field } from "@/components/ui/form";
import { MasterDataTabs } from "../MasterDataTabs";
import { deleteStore, saveStore } from "../actions";
import { formatBusinessDate } from "@/lib/format";
import type { Brand, Store } from "@/lib/types";

export const metadata = { title: "Stores" };

function storeFields(brands: Brand[], store?: Store): Field[] {
  return [
    {
      kind: "select",
      name: "brand_id",
      label: "Brand",
      required: true,
      placeholder: "— choose a brand —",
      options: brands.map((b) => ({ value: b.id, label: b.name })),
      defaultValue: store?.brand_id,
    },
    {
      kind: "text",
      name: "name",
      label: "Store name",
      required: true,
      placeholder: "e.g. Crossroads",
      defaultValue: store?.name,
    },
    {
      kind: "text",
      name: "code",
      label: "Store code",
      help: "The code the POS export uses, if it has one. Import matches on this first.",
      defaultValue: store?.code,
      width: "half",
    },
    {
      kind: "text",
      name: "location",
      label: "Location",
      placeholder: "e.g. Banilad, Cebu City",
      defaultValue: store?.location,
      width: "half",
    },
    {
      kind: "date",
      name: "opening_date",
      label: "Opening date",
      help: "Used to flag stores that opened mid-period in same-store comparisons.",
      defaultValue: store?.opening_date,
      width: "half",
    },
    {
      kind: "date",
      name: "closing_date",
      label: "Closing date",
      help: "Leave blank while the store is trading.",
      defaultValue: store?.closing_date,
      width: "half",
    },
    {
      kind: "checkbox",
      name: "active",
      label: "Active",
      defaultChecked: store ? store.active : true,
    },
  ];
}

export default async function StoresPage() {
  const supabase = await createClient();

  const [{ data: brands }, { data: stores, error }] = await Promise.all([
    supabase.from("brands").select("*").order("name"),
    supabase.from("stores").select("*").order("name"),
  ]);

  const brandList = (brands ?? []) as Brand[];
  const brandById = new Map(brandList.map((b) => [b.id, b]));
  const storeList = ((stores ?? []) as Store[]).sort((a, b) => {
    const byBrand = (brandById.get(a.brand_id)?.name ?? "").localeCompare(
      brandById.get(b.brand_id)?.name ?? "",
    );
    return byBrand !== 0 ? byBrand : a.name.localeCompare(b.name);
  });

  const canAdd = brandList.length > 0;

  return (
    <>
      <MasterDataTabs />
      <PageHeader
        title="Stores"
        description="Every outlet in the group. Sales rows are filed per store and per business date."
        actions={
          canAdd ? (
            <FormDialogButton
              action={saveStore}
              fields={storeFields(brandList)}
              title="Add store"
              triggerLabel="Add store"
              submitLabel="Add store"
            />
          ) : null
        }
      />

      <Card>
        {error ? (
          <EmptyState title="Could not load stores" description={error.message} />
        ) : !canAdd ? (
          <EmptyState
            title="Add a brand first"
            description="Every store belongs to a brand, so brands have to exist before stores can."
            action={
              <LinkButton href="/master-data/brands" variant="primary">
                Go to Brands
              </LinkButton>
            }
          />
        ) : storeList.length === 0 ? (
          <EmptyState
            title="No stores yet"
            description="Add each outlet, with its opening date where you know it — same-store growth depends on it."
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Store</Th>
                <Th>Brand</Th>
                <Th>Code</Th>
                <Th>Location</Th>
                <Th>Opened</Th>
                <Th>Status</Th>
                <Th align="right">
                  <span className="sr-only">Actions</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {storeList.map((store) => (
                <tr key={store.id} className="hover:bg-paper-sunken/60">
                  <Td className="font-medium">{store.name}</Td>
                  <Td className="text-ink-muted">
                    {brandById.get(store.brand_id)?.name ?? "—"}
                  </Td>
                  <Td className="font-mono text-xs text-ink-muted">
                    {store.code ?? "—"}
                  </Td>
                  <Td className="text-ink-muted">{store.location ?? "—"}</Td>
                  <Td className="text-ink-muted">
                    {store.opening_date ? formatBusinessDate(store.opening_date) : "—"}
                  </Td>
                  <Td>
                    {store.closing_date ? (
                      <Badge tone="negative">
                        Closed {formatBusinessDate(store.closing_date)}
                      </Badge>
                    ) : (
                      <Badge tone={store.active ? "positive" : "neutral"}>
                        {store.active ? "Active" : "Inactive"}
                      </Badge>
                    )}
                  </Td>
                  <Td align="right">
                    <div className="flex items-center justify-end gap-2">
                      <FormDialogButton
                        action={saveStore}
                        fields={storeFields(brandList, store)}
                        hidden={{ id: store.id }}
                        title={`Edit ${store.name}`}
                        triggerLabel="Edit"
                        submitLabel="Save changes"
                        variant="secondary"
                        triggerClassName="px-2 py-1 text-xs"
                      />
                      <ConfirmButton
                        action={deleteStore}
                        hidden={{ id: store.id }}
                        label="Delete"
                        confirmMessage={`Delete ${store.name}? This is only possible while no sales rows reference it. To retire a trading store, set a closing date instead.`}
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
