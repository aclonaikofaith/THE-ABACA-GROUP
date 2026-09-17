import "server-only";

import type { PostgrestError } from "@supabase/supabase-js";
import type { ActionResult } from "@/lib/types";

/**
 * Turns Postgres errors into something an operations manager can act on.
 * Raw messages like 'duplicate key value violates unique constraint
 * "items_name_unique_per_brand"' are accurate but useless on screen.
 */
export function describeDbError(error: PostgrestError): string {
  const constraint = error.message.match(/constraint "([^"]+)"/)?.[1];

  const byConstraint: Record<string, string> = {
    brands_name_key: "A brand with that name already exists.",
    stores_name_unique_per_brand: "That brand already has a store with this name.",
    stores_code_key: "That store code is already used by another store.",
    stores_dates_ordered: "The closing date cannot be before the opening date.",
    items_name_unique_per_brand: "That brand already has an item with this name.",
    items_code_per_brand: "That item code is already used within this brand.",
    categories_name_per_parent: "A category with that name already exists here.",
    dayparts_name_key: "A daypart with that name already exists.",
    dayparts_hours_ordered: "The end hour must be after the start hour.",
    app_users_email_lowercase: "Enter the email in lower case.",
  };

  if (constraint && byConstraint[constraint]) return byConstraint[constraint];

  switch (error.code) {
    case "23505":
      return "That record already exists.";
    case "23503":
      return "This record is still referenced by other data, so it cannot be removed. Mark it inactive instead.";
    case "42501":
      return "You do not have permission to make this change.";
    default:
      return error.message;
  }
}

export function ok(message?: string): ActionResult {
  return { ok: true, message };
}

export function fail(error: string): ActionResult {
  return { ok: false, error };
}

/** Reads a trimmed string from a form, returning null for blanks. */
export function str(formData: FormData, key: string): string | null {
  const raw = formData.get(key);
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed === "" ? null : trimmed;
}

export function bool(formData: FormData, key: string): boolean {
  return formData.get(key) === "on" || formData.get(key) === "true";
}

export function num(formData: FormData, key: string): number | null {
  const raw = str(formData, key);
  if (raw === null) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * `next` comes from the URL, so it is attacker-controllable. Only same-site
 * paths may be redirected to — an absolute URL here would be an open redirect.
 */
export function safeNextPath(next: string | null | undefined, fallback = "/dashboard") {
  if (!next) return fallback;
  return next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}
