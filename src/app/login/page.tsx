import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthState } from "@/lib/auth";
import { safeNextPath } from "@/lib/actions";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const nextParam = safeNextPath(
    typeof params.next === "string" ? params.next : null,
  );
  const error = typeof params.error === "string" ? params.error : null;
  const email = typeof params.email === "string" ? params.email : null;

  const state = await getAuthState();
  if (state.status === "ok") redirect(nextParam);

  return (
    <main className="flex min-h-screen items-center justify-center bg-paper-sunken px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">
            The Abaca Group
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink">
            Sales Intelligence
          </h1>
        </div>

        <div className="rounded-card border border-paper-line bg-paper p-6 shadow-card">
          {error === "not_allowed" ? (
            <p className="mb-5 rounded-md border border-warning/30 bg-warning/5 px-3 py-2 text-sm text-ink">
              {email ? <strong>{email}</strong> : "That account"} is not on the
              access list. Ask an administrator to add you, then sign in again.
            </p>
          ) : null}
          {error === "link_invalid" ? (
            <p className="mb-5 rounded-md border border-warning/30 bg-warning/5 px-3 py-2 text-sm text-ink">
              That sign-in link has expired or was already used. Request a new one.
            </p>
          ) : null}

          <LoginForm next={nextParam} />
        </div>

        <p className="mt-6 text-center text-xs text-ink-faint">
          Access is by invitation. Contact Operations to be added.
        </p>
      </div>
    </main>
  );
}
