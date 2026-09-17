import { createClient } from "@/lib/supabase/server";
import { Card, Callout, EmptyState, PageHeader, Table, Td, Th } from "@/components/ui";
import { ConfirmButton, FormDialogButton, type Field } from "@/components/ui/form";
import { MasterDataTabs } from "../MasterDataTabs";
import { deleteCategory, saveCategory } from "../actions";
import type { Category } from "@/lib/types";

export const metadata = { title: "Categories" };

type CategoryNode = Category & { depth: number; path: string; itemCount: number };

/**
 * Flattens the category tree into display order (parents immediately followed
 * by their children) and carries each node's depth and full path.
 */
function flatten(categories: Category[]): CategoryNode[] {
  const byParent = new Map<string | null, Category[]>();
  for (const c of categories) {
    const key = c.parent_id;
    byParent.set(key, [...(byParent.get(key) ?? []), c]);
  }
  for (const list of byParent.values()) {
    list.sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
  }

  const out: CategoryNode[] = [];
  const walk = (parentId: string | null, depth: number, prefix: string) => {
    for (const c of byParent.get(parentId) ?? []) {
      const path = prefix ? `${prefix} > ${c.name}` : c.name;
      out.push({ ...c, depth, path, itemCount: 0 });
      walk(c.id, depth + 1, path);
    }
  };
  walk(null, 0, "");
  return out;
}

function categoryFields(nodes: CategoryNode[], category?: Category): Field[] {
  return [
    {
      kind: "text",
      name: "name",
      label: "Category name",
      required: true,
      placeholder: "e.g. Breads",
      defaultValue: category?.name,
    },
    {
      kind: "select",
      name: "parent_id",
      label: "Sits under",
      placeholder: "— top level —",
      help: "Leave blank for a top-level group such as Food or Beverages.",
      options: nodes
        .filter((n) => n.id !== category?.id)
        .map((n) => ({ value: n.id, label: n.path })),
      defaultValue: category?.parent_id,
      width: "half",
    },
    {
      kind: "number",
      name: "sort",
      label: "Sort order",
      help: "Lower numbers appear first among siblings.",
      defaultValue: category?.sort ?? 0,
      step: 1,
      width: "half",
    },
  ];
}

export default async function CategoriesPage() {
  const supabase = await createClient();

  const [{ data: categories, error }, { data: items }] = await Promise.all([
    supabase.from("categories").select("*"),
    supabase.from("items").select("category_id"),
  ]);

  const nodes = flatten((categories ?? []) as Category[]);
  const itemCounts = new Map<string, number>();
  for (const i of items ?? []) {
    if (i.category_id) {
      itemCounts.set(i.category_id, (itemCounts.get(i.category_id) ?? 0) + 1);
    }
  }

  return (
    <>
      <MasterDataTabs />
      <PageHeader
        title="Categories"
        description="The reporting tree — Food > Breads, Beverages > Coffee. Filters such as “breads only” read straight from it."
        actions={
          <FormDialogButton
            action={saveCategory}
            fields={categoryFields(nodes)}
            title="Add category"
            triggerLabel="Add category"
            submitLabel="Add category"
          />
        }
      />

      <div className="space-y-4">
        <Callout>
          Categories are shared across brands. Where two brands call the same
          thing by different names, map both to one category so group-level
          reporting adds up.
        </Callout>

        <Card>
          {error ? (
            <EmptyState title="Could not load categories" description={error.message} />
          ) : nodes.length === 0 ? (
            <EmptyState
              title="No categories yet"
              description="Start with the top-level groups (Food, Beverages, Retail), then add subcategories underneath them."
            />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Category</Th>
                  <Th align="right">Items</Th>
                  <Th align="right">Sort</Th>
                  <Th align="right">
                    <span className="sr-only">Actions</span>
                  </Th>
                </tr>
              </thead>
              <tbody>
                {nodes.map((node) => (
                  <tr key={node.id} className="hover:bg-paper-sunken/60">
                    <Td>
                      <span
                        style={{ paddingLeft: `${node.depth * 1.25}rem` }}
                        className={node.depth === 0 ? "font-medium" : "text-ink-muted"}
                      >
                        {node.depth > 0 ? (
                          <span aria-hidden className="mr-1.5 text-ink-faint">
                            ↳
                          </span>
                        ) : null}
                        {node.name}
                      </span>
                    </Td>
                    <Td align="right">{itemCounts.get(node.id) ?? 0}</Td>
                    <Td align="right" className="text-ink-muted">
                      {node.sort}
                    </Td>
                    <Td align="right">
                      <div className="flex items-center justify-end gap-2">
                        <FormDialogButton
                          action={saveCategory}
                          fields={categoryFields(nodes, node)}
                          hidden={{ id: node.id }}
                          title={`Edit ${node.name}`}
                          triggerLabel="Edit"
                          submitLabel="Save changes"
                          variant="secondary"
                          triggerClassName="px-2 py-1 text-xs"
                        />
                        <ConfirmButton
                          action={deleteCategory}
                          hidden={{ id: node.id }}
                          label="Delete"
                          confirmMessage={`Delete ${node.name}? This is only possible while it has no subcategories.`}
                        />
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      </div>
    </>
  );
}
