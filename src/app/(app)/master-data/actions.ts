"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { assertAdmin } from "@/lib/auth";
import { bool, describeDbError, fail, num, ok, str } from "@/lib/actions";
import type { ActionResult } from "@/lib/types";

const SECTION = "/master-data";

function revalidateMasterData() {
  revalidatePath(SECTION, "layout");
}

async function adminClient() {
  const admin = await assertAdmin();
  if (!admin) return null;
  return createClient();
}

/* ========================================================================== */
/* Brands                                                                     */
/* ========================================================================== */

export async function saveBrand(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const supabase = await adminClient();
  if (!supabase) return fail("Administrators only.");

  const id = str(formData, "id");
  const name = str(formData, "name");
  if (!name) return fail("A brand name is required.");

  const payload = {
    name,
    cuisine: str(formData, "cuisine"),
    active: bool(formData, "active"),
  };

  const { error } = id
    ? await supabase.from("brands").update(payload).eq("id", id)
    : await supabase.from("brands").insert(payload);

  if (error) return fail(describeDbError(error));
  revalidateMasterData();
  return ok(id ? "Brand updated." : "Brand added.");
}

export async function deleteBrand(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const supabase = await adminClient();
  if (!supabase) return fail("Administrators only.");

  const id = str(formData, "id");
  if (!id) return fail("Missing brand.");

  const { error } = await supabase.from("brands").delete().eq("id", id);
  if (error) return fail(describeDbError(error));
  revalidateMasterData();
  return ok("Brand deleted.");
}

/* ========================================================================== */
/* Stores                                                                     */
/* ========================================================================== */

export async function saveStore(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const supabase = await adminClient();
  if (!supabase) return fail("Administrators only.");

  const id = str(formData, "id");
  const name = str(formData, "name");
  const brandId = str(formData, "brand_id");
  if (!name) return fail("A store name is required.");
  if (!brandId) return fail("Choose the brand this store belongs to.");

  const payload = {
    brand_id: brandId,
    name,
    code: str(formData, "code"),
    location: str(formData, "location"),
    opening_date: str(formData, "opening_date"),
    closing_date: str(formData, "closing_date"),
    active: bool(formData, "active"),
  };

  const { error } = id
    ? await supabase.from("stores").update(payload).eq("id", id)
    : await supabase.from("stores").insert(payload);

  if (error) return fail(describeDbError(error));
  revalidateMasterData();
  return ok(id ? "Store updated." : "Store added.");
}

export async function deleteStore(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const supabase = await adminClient();
  if (!supabase) return fail("Administrators only.");

  const id = str(formData, "id");
  if (!id) return fail("Missing store.");

  const { error } = await supabase.from("stores").delete().eq("id", id);
  if (error) return fail(describeDbError(error));
  revalidateMasterData();
  return ok("Store deleted.");
}

/* ========================================================================== */
/* Categories                                                                 */
/* ========================================================================== */

export async function saveCategory(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const supabase = await adminClient();
  if (!supabase) return fail("Administrators only.");

  const id = str(formData, "id");
  const name = str(formData, "name");
  const parentId = str(formData, "parent_id");
  if (!name) return fail("A category name is required.");

  // A category tree with a loop in it breaks every roll-up that walks it.
  if (id && parentId) {
    if (parentId === id) return fail("A category cannot be its own parent.");

    const { data: all } = await supabase.from("categories").select("id, parent_id");
    const parentOf = new Map((all ?? []).map((c) => [c.id, c.parent_id]));

    let cursor: string | null | undefined = parentId;
    const seen = new Set<string>();
    while (cursor) {
      if (cursor === id) {
        return fail("That parent sits underneath this category, which would create a loop.");
      }
      if (seen.has(cursor)) break;
      seen.add(cursor);
      cursor = parentOf.get(cursor) ?? null;
    }
  }

  const payload = {
    name,
    parent_id: parentId,
    sort: num(formData, "sort") ?? 0,
  };

  const { error } = id
    ? await supabase.from("categories").update(payload).eq("id", id)
    : await supabase.from("categories").insert(payload);

  if (error) return fail(describeDbError(error));
  revalidateMasterData();
  return ok(id ? "Category updated." : "Category added.");
}

export async function deleteCategory(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const supabase = await adminClient();
  if (!supabase) return fail("Administrators only.");

  const id = str(formData, "id");
  if (!id) return fail("Missing category.");

  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) return fail(describeDbError(error));
  revalidateMasterData();
  return ok("Category deleted.");
}

/* ========================================================================== */
/* Items                                                                      */
/* ========================================================================== */

export async function saveItem(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const supabase = await adminClient();
  if (!supabase) return fail("Administrators only.");

  const id = str(formData, "id");
  const name = str(formData, "name");
  const brandId = str(formData, "brand_id");
  if (!name) return fail("An item name is required.");
  if (!brandId) return fail("Choose the brand this item belongs to.");

  const payload = {
    brand_id: brandId,
    name,
    code: str(formData, "code"),
    category_id: str(formData, "category_id"),
    active: bool(formData, "active"),
  };

  const { error } = id
    ? await supabase.from("items").update(payload).eq("id", id)
    : await supabase.from("items").insert(payload);

  if (error) return fail(describeDbError(error));
  revalidateMasterData();
  return ok(id ? "Item updated." : "Item added.");
}

export async function deleteItem(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const supabase = await adminClient();
  if (!supabase) return fail("Administrators only.");

  const id = str(formData, "id");
  if (!id) return fail("Missing item.");

  const { error } = await supabase.from("items").delete().eq("id", id);
  if (error) return fail(describeDbError(error));
  revalidateMasterData();
  return ok("Item deleted.");
}

/* ========================================================================== */
/* Dayparts                                                                   */
/* ========================================================================== */

export async function saveDaypart(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const supabase = await adminClient();
  if (!supabase) return fail("Administrators only.");

  const id = str(formData, "id");
  const name = str(formData, "name");
  const startHour = num(formData, "start_hour");
  const endHour = num(formData, "end_hour");

  if (!name) return fail("A daypart name is required.");
  if (startHour === null || endHour === null) {
    return fail("Both a start hour and an end hour are required.");
  }
  if (!Number.isInteger(startHour) || startHour < 0 || startHour > 23) {
    return fail("The start hour must be a whole number between 0 and 23.");
  }
  if (!Number.isInteger(endHour) || endHour < 1 || endHour > 24) {
    return fail("The end hour must be a whole number between 1 and 24.");
  }
  if (endHour <= startHour) return fail("The end hour must be after the start hour.");

  const payload = {
    name,
    start_hour: startHour,
    end_hour: endHour,
    sort: num(formData, "sort") ?? 0,
  };

  const { error } = id
    ? await supabase.from("dayparts").update(payload).eq("id", id)
    : await supabase.from("dayparts").insert(payload);

  if (error) return fail(describeDbError(error));
  revalidateMasterData();
  return ok(id ? "Daypart updated." : "Daypart added.");
}

export async function deleteDaypart(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const supabase = await adminClient();
  if (!supabase) return fail("Administrators only.");

  const id = str(formData, "id");
  if (!id) return fail("Missing daypart.");

  const { error } = await supabase.from("dayparts").delete().eq("id", id);
  if (error) return fail(describeDbError(error));
  revalidateMasterData();
  return ok("Daypart deleted.");
}
