import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type AppRole = "admin" | "viewer";

export type AppUser = {
  email: string;
  displayName: string | null;
  role: AppRole;
};

export type AuthState =
  | { status: "anonymous" }
  | { status: "not_allowed"; email: string }
  | { status: "ok"; user: AppUser };

/**
 * Resolves the caller once per request. `cache` keeps the layout, the page and
 * any server action in the same render from each paying for the round trip.
 */
export const getAuthState = cache(async (): Promise<AuthState> => {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email) return { status: "anonymous" };

  const email = user.email.toLowerCase();

  const { data } = await supabase
    .from("app_users")
    .select("email, display_name, role, active")
    .eq("email", email)
    .maybeSingle();

  if (!data || !data.active) return { status: "not_allowed", email };

  return {
    status: "ok",
    user: {
      email: data.email,
      displayName: data.display_name,
      role: data.role as AppRole,
    },
  };
});

/** For pages: guarantees an allowlisted user or redirects away. */
export async function requireUser(): Promise<AppUser> {
  const state = await getAuthState();
  if (state.status === "ok") return state.user;
  if (state.status === "not_allowed") {
    redirect(`/login?error=not_allowed&email=${encodeURIComponent(state.email)}`);
  }
  redirect("/login");
}

/**
 * For admin-only pages and every mutating server action. Viewers are shown a
 * 403-ish page rather than silently failing a write.
 */
export async function requireAdmin(): Promise<AppUser> {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/forbidden");
  return user;
}

/** For server actions, which should return an error rather than redirect. */
export async function assertAdmin(): Promise<AppUser | null> {
  const state = await getAuthState();
  if (state.status !== "ok" || state.user.role !== "admin") return null;
  return state.user;
}
