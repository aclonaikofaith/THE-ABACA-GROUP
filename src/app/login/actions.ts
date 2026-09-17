"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { fail, ok, safeNextPath, str } from "@/lib/actions";
import { SITE_URL } from "@/lib/env";
import type { ActionResult } from "@/lib/types";

/**
 * A signed-in user who is not on the allowlist is signed straight back out.
 * RLS already gives them nothing, but leaving a dead session in place produces
 * a confusing empty app rather than a clear "ask Aiko for access".
 */
async function enforceAllowlist(email: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("app_users")
    .select("email, active")
    .eq("email", email.toLowerCase())
    .maybeSingle();

  if (!data || !data.active) {
    await supabase.auth.signOut();
    return fail(
      `${email} is not on the access list for this system. Ask an administrator to add you.`,
    );
  }
  return ok();
}

export async function signInWithPassword(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const email = str(formData, "email")?.toLowerCase();
  const password = str(formData, "password");
  const next = safeNextPath(str(formData, "next"));

  if (!email || !password) return fail("Enter your email and password.");

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return fail(
      error.message === "Invalid login credentials"
        ? "That email and password do not match."
        : error.message,
    );
  }

  const allowed = await enforceAllowlist(email);
  if (allowed && !allowed.ok) return allowed;

  revalidatePath("/", "layout");
  redirect(next);
}

export async function sendMagicLink(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const email = str(formData, "email")?.toLowerCase();
  const next = safeNextPath(str(formData, "next"));
  if (!email) return fail("Enter your email address.");

  const supabase = await createClient();

  // Prefer the real request origin so preview deployments link back to
  // themselves rather than to production.
  const origin = (await headers()).get("origin") ?? SITE_URL();

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
      // Do not silently create accounts for strangers; the allowlist decides
      // who exists.
      shouldCreateUser: false,
    },
  });

  if (error) {
    return fail(
      error.message.toLowerCase().includes("signups not allowed")
        ? "No account exists for that email. Ask an administrator to add you."
        : error.message,
    );
  }

  return ok(`Check ${email} for a sign-in link. It expires in one hour.`);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}
