"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import clsx from "clsx";
import { Button } from "@/components/ui";
import { sendMagicLink, signInWithPassword } from "./actions";
import type { ActionResult } from "@/lib/types";

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className="w-full">
      {pending ? "Working…" : label}
    </Button>
  );
}

export function LoginForm({ next }: { next: string }) {
  const [mode, setMode] = useState<"password" | "magic">("password");
  const action = mode === "password" ? signInWithPassword : sendMagicLink;
  const [state, formAction] = useActionState<ActionResult, FormData>(action, null);

  return (
    <div>
      <div
        className="mb-5 flex rounded-md border border-paper-line bg-paper-sunken p-0.5"
        role="tablist"
      >
        {(
          [
            ["password", "Password"],
            ["magic", "Email link"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={mode === value}
            onClick={() => setMode(value)}
            className={clsx(
              "flex-1 rounded px-3 py-1.5 text-sm font-medium transition-colors",
              mode === value
                ? "bg-paper text-ink shadow-sm"
                : "text-ink-muted hover:text-ink",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* key remounts the form when the mode changes so a stale error or
          success message from the other mode does not linger. */}
      <form key={mode} action={formAction} className="space-y-4">
        <input type="hidden" name="next" value={next} />

        <div>
          <label htmlFor="email" className="field-label">
            Work email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            required
            placeholder="you@theabacagroup.com"
            className="field-input mt-1.5"
          />
        </div>

        {mode === "password" ? (
          <div>
            <label htmlFor="password" className="field-label">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className="field-input mt-1.5"
            />
          </div>
        ) : (
          <p className="text-sm text-ink-muted">
            We will email you a link that signs you in. No password needed.
          </p>
        )}

        {state && !state.ok ? (
          <p className="rounded-md border border-negative/30 bg-negative/5 px-3 py-2 text-sm text-negative">
            {state.error}
          </p>
        ) : null}

        {state?.ok && state.message ? (
          <p className="rounded-md border border-accent/30 bg-accent-soft px-3 py-2 text-sm text-accent">
            {state.message}
          </p>
        ) : null}

        <Submit label={mode === "password" ? "Sign in" : "Email me a link"} />
      </form>
    </div>
  );
}
