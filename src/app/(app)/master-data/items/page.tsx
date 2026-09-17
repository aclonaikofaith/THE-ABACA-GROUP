import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import {
  Badge,
  Card,
  EmptyState,
  LinkButton,
  PageHeader,
  Table,
  TableSkeleton,
  Td,
  Th,
} from "@/components/ui";
import { ConfirmButton, FormDialogButton, type Field } from "@/components/ui/form";
import { MasterDataTabs } from "../MasterDataTabs";
import { deleteItem, saveItem } from "../actions";
import { ItemFilters } from "./ItemFilters";
import type { Brand, Category, Item } from "@/lib/types";

export const metadata = { title: "Items" };

const PAGE_SIZE = 50;

function categoryPaths(categories: Category[]) {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const path = (c: Category): string => {
    const parent = c.parent_id ? byId.get(c.parent_id) : undefined;
    return parent ? `${path(parent)} > ${c.name}` : c.name;
  };
  return new Map(categories.map((c) => [c.id, path(c)]));
}

function itemFields(
  brands: Brand[],
  categories: { id: string; label: string }[],
  item?: Item,
): Field[] {
  return [
    {
      kind: "select",
      name: "brand_id",
      label: "Brand",
      required: true,
      placeholder: "— choose a brand —",
      options: brands.map((b) => ({ value: b.id, label: b.name })),
      defaultValue: item?.brand_id,
    },
    {
      kind: "text",
      name: "name",
      label: "Item name",
      required: true,
      placeholder: "e.g. Sourdough Loaf",
      defaultValue: item?.name,
    },
    {
      kind: "text",
      name: "code",
      label: "Item code",
      help: "The POS code, where there is one. Unique within a brand.",
      defaultValue: item?.code,
      width: "half",
    },
    {
      kind: "select",
      name: "category_id",
      label: "Category",
      placeholder: "— uncategorised —",
      options: categories.map((c) => ({ value: c.id, label: c.label })),
      defaultValue: item?.category_id,
      width: "half",
    },
    {
      kind: "checkbox",
      name: "active",
      label: "Active",
      help: "Delisted items stay in historical reports; untick to keep them out of new work.",
      defaultChecked: item ? item.active : true,
    },
  ];
}

async function ItemsTable({
  q,
  brand,
  status,
  page,
}: {
  q: string;
  brand: string;
  status: string;
  page: number;
}) {
  const supabase = await createClient();

  const [{ data: brands }, { data: categories }] = await Promise.all([
    supabase.from("brands").select("*").order("name"),
    supabase.from("categories").select("*"),
  ]);

  const brandList = (brands ?? []) as Brand[];
  const categoryList = (categories ?? []) as Category[];
  const paths = categoryPaths(categoryList);
  const categoryOptions = categoryList
    .map((c) => ({ id: c.id, label: paths.get(c.id) ?? c.name }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const brandById = new Map(brandList.map((b) => [b.id, b]));

  if (brandList.length === 0) {
    return (
      <Card>
        <EmptyState
          title="Add a brand first"
          description="Items belong to a brand, so brands have to exist before items can."
          action={
            <LinkButton href="/master-data/brands" variant="primary">
              Go to Brands
            </LinkButton>
          }
        />
      </Card>
    );
  }

  let query = supabase
    .from("items")
    .select("*", { count: "exact" })
    .order("name")
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  if (q) {
    // Escape PostgREST's or() separators so a comma or paren in the search
    // text cannot break out of the filter expression.
    const safe = q.replace(/[,()*\\]/g, " ").trim();
    if (safe) query = query.or(`name.ilike.%${safe}%,code.ilike.%${safe}%`);
  }
  if (brand) query = query.eq("brand_id", brand);
  if (status === "active") query = query.eq("active", true);
  if (status === "inactive") query = query.eq("active", false);

  const { data: items, count, error } = await query;
  const total = count ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const filtered = Boolean(q || brand || status);

  const buildHref = (nextPage: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (brand) params.set("brand", brand);
    if (status) params.set("status", status);
    if (nextPage > 1) params.set("page", String(nextPage));
    const qs = params.toString();
    return qs ? `?${qs}` : "/master-data/items";
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <ItemFilters brands={brandList.map((b) => ({ id: b.id, name: b.name }))} />
        <FormDialogButton
          action={saveItem}
          fields={itemFields(brandList, categoryOptions)}
          title="Add item"
          triggerLabel="Add item"
          submitLabel="Add item"
        />
      </div>

      <Card>
        {error ? (
          <EmptyState title="Could not load items" description={error.message} />
        ) : !items || items.length === 0 ? (
          <EmptyState
            title={filtered ? "No items match these filters" : "No items yet"}
            description={
              filtered
                ? "Try a broader search, or clear the brand and status filters."
                : "Add items here, or let the import create them: unmatched POS names land in the Item Mapping queue from Phase 2 onward."
            }
          />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Item</Th>
                  <Th>Brand</Th>
                  <Th>Code</Th>
                  <Th>Category</Th>
                  <Th>Status</Th>
                  <Th align="right">
                    <span className="sr-only">Actions</span>
                  </Th>
                </tr>
              </thead>
              <tbody>
                {(items as Item[]).map((item) => (
                  <tr key={item.id} className="hover:bg-paper-sunken/60">
                    <Td className="font-medium">{item.name}</Td>
                    <Td className="text-ink-muted">
                      {brandById.get(item.brand_id)?.name ?? "—"}
                    </Td>
                    <Td className="font-mono text-xs text-ink-muted">
                      {item.code ?? "—"}
                    </Td>
                    <Td className="text-ink-muted">
                      {item.category_id ? (
                        (paths.get(item.category_id) ?? "—")
                      ) : (
                        <span className="text-warning">Uncategorised</span>
                      )}
                    </Td>
                    <Td>
                      <Badge tone={item.active ? "positive" : "neutral"}>
                        {item.active ? "Active" : "Inactive"}
                      </Badge>
                    </Td>
                    <Td align="right">
                      <div className="flex items-center justify-end gap-2">
                        <FormDialogButton
                          action={saveItem}
                          fields={itemFields(brandList, categoryOptions, item)}
                          hidden={{ id: item.id }}
                          title={`Edit ${item.name}`}
                          triggerLabel="Edit"
                          submitLabel="Save changes"
                          variant="secondary"
                          triggerClassName="px-2 py-1 text-xs"
                        />
                        <ConfirmButton
                          action={deleteItem}
                          hidden={{ id: item.id }}
                          label="Delete"
                          confirmMessage={`Delete ${item.name}? This is only possible while no sales, costing or recipes reference it. To delist it, untick Active instead.`}
                        />
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>

            <div className="flex items-center justify-between gap-3 px-5 py-3 text-sm text-ink-muted">
              <span>
                {total.toLocaleString()} item{total === 1 ? "" : "s"}
                {pageCount > 1 ? ` · page ${page} of ${pageCount}` : ""}
              </span>
              {pageCount > 1 ? (
                <div className="flex gap-2">
                  {page > 1 ? (
                    <Link href={buildHref(page - 1)} className="hover:text-ink">
                      ← Previous
                    </Link>
                  ) : null}
                  {page < pageCount ? (
                    <Link href={buildHref(page + 1)} className="hover:text-ink">
                      Next →
                    </Link>
                  ) : null}
                </div>
              ) : null}
            </div>
          </>
        )}
      </Card>
    </div>
  );
}

export default async function ItemsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const one = (key: string) =>
    typeof params[key] === "string" ? (params[key] as string) : "";
  const page = Math.max(1, Number(one("page")) || 1);

  return (
    <>
      <MasterDataTabs />
      <PageHeader
        title="Items"
        description="The master list of menu items. POS names are linked to these through aliases, so a renamed item keeps its history."
      />
      <Suspense
        key={`${one("q")}|${one("brand")}|${one("status")}|${page}`}
        fallback={
          <Card>
            <TableSkeleton rows={8} cols={5} />
          </Card>
        }
      >
        <ItemsTable
          q={one("q")}
          brand={one("brand")}
          status={one("status")}
          page={page}
        />
      </Suspense>
    </>
  );
}
