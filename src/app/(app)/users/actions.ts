"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertAdmin } from "@/lib/auth";
import { bool, describeDbError, fail, ok, str } from "@/lib/actions";
import { SITE_URL } from "@/lib/env";
import type { ActionResult } from "@/lib/types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Sends a Supabase invite, which creates the auth account and emails a link.
 * Being on the allowlist is necessary but not sufficient: without an auth
 * account there is nothing to sign in to.
 */
async function sendInvite(email: string): Promise<{ sent: boolean; note: string }> {
  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return {
      sent: false,
      note: "No invitation was emailed — SUPABASE_SERVICE_ROLE_KEY is not configured on the server.",
    };
  }

  const origin = (await headers()).get("origin") ?? SITE_URL();
  const { error } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${origin}/auth/callback`,
  });

  if (!error) return { sent: true, note: `An invitation was emailed to ${email}.` };

  const alreadyExists =
    error.status === 422 ||
    /already been registered|already exists/i.test(error.message);

  return {
    sent: false,
    note: alreadyExists
      ? `${email} already has an account, so no new invitation was sent. They can sign in now.`
      : `The allowlist was updated, but the invitation could not be sent: ${error.message}`,
  };
}

export async function addUser(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const admin = await assertAdmin();
  if (!admin) return fail("Administrators only.");

  const email = str(formData, "email")?.toLowerCase();
  const role = str(formData, "role") ?? "viewer";

  if (!email || !EMAIL_RE.test(email)) return fail("Enter a valid email address.");
  if (role !== "admin" && role !== "viewer") return fail("Choose a role.");

  const supabase = await createClient();
  const { error } = await supabase.from("app_users").insert({
    email,
    display_name: str(formData, "display_name"),
    role,
    active: true,
  });

  if (error) {
    return fail(
      error.code === "23505"
        ? `${email} is already on the access list.`
        : describeDbError(error),
    );
  }

  const invite = await sendInvite(email);
  revalidatePath("/users");
  return ok(invite.note);
}

export async function updateUser(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const admin = await assertAdmin();
  if (!admin) return fail("Administrators only.");

  const email = str(formData, "email")?.toLowerCase();
  const role = str(formData, "role") ?? "viewer";
  const active = bool(formData, "active");

  if (!email) return fail("Missing user.");
  if (role !== "admin" && role !== "viewer") return fail("Choose a role.");

  // Locking yourself out is easy to do and tedious to undo.
  if (email === admin.email && (role !== "admin" || !active)) {
    return fail("You cannot remove your own administrator access. Ask another admin to do it.");
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("app_users")
    .update({ display_name: str(formData, "display_name"), role, active })
    .eq("email", email);

  if (error) {
    return fail(
      /At least one active admin/.test(error.message)
        ? "This is the last active administrator — promote someone else first."
        : describeDbError(error),
    );
  }

  revalidatePath("/users");
  return ok("User updated.");
}

export async function removeUser(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const admin = await assertAdmin();
  if (!admin) return fail("Administrators only.");

  const email = str(formData, "email")?.toLowerCase();
  if (!email) return fail("Missing user.");
  if (email === admin.email) return fail("You cannot remove your own access.");

  const supabase = await createClient();
  const { error } = await supabase.from("app_users").delete().eq("email", email);

  if (error) {
    return fail(
      /At least one active admin/.test(error.message)
        ? "This is the last active administrator — promote someone else first."
        : describeDbError(error),
    );
  }

  revalidatePath("/users");
  return ok("Access removed.");
}

export async function resendInvite(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const admin = await assertAdmin();
  if (!admin) return fail("Administrators only.");

  const email = str(formData, "email")?.toLowerCase();
  if (!email) return fail("Missing user.");

  const invite = await sendInvite(email);
  return invite.sent ? ok(invite.note) : fail(invite.note);
}
