/**
 * Hand-written row types for the tables Phase 1 touches. Once the schema
 * settles, these can be replaced wholesale by
 * `supabase gen types typescript --linked > src/lib/database.types.ts`.
 */

export type Brand = {
  id: string;
  name: string;
  cuisine: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
};

export type Store = {
  id: string;
  brand_id: string;
  name: string;
  code: string | null;
  location: string | null;
  opening_date: string | null;
  closing_date: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
};

export type Category = {
  id: string;
  name: string;
  parent_id: string | null;
  sort: number;
  created_at: string;
  updated_at: string;
};

export type Item = {
  id: string;
  brand_id: string;
  code: string | null;
  name: string;
  category_id: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
};

export type Daypart = {
  id: string;
  name: string;
  start_hour: number;
  end_hour: number;
  sort: number;
};

export type AppUserRow = {
  email: string;
  display_name: string | null;
  role: "admin" | "viewer";
  active: boolean;
  created_at: string;
};

/** Uniform result shape for every server action, consumed by `useActionState`. */
export type ActionResult =
  | { ok: true; message?: string }
  | { ok: false; error: string }
  | null;
