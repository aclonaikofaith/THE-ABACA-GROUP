"use client";

import { useState } from "react";
import { Badge } from "@/components/ui";
import type { AppUser } from "@/lib/auth";

export function UserMenu({
  user,
  signOutAction,
}: {
  user: AppUser;
  signOutAction: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const initials = (user.displayName ?? user.email)
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-paper-sunken"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent">
          {initials}
        </span>
        <span className="hidden max-w-[12rem] truncate text-ink-muted sm:inline">
          {user.displayName ?? user.email}
        </span>
      </button>

      {open ? (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} aria-hidden />
          <div
            role="menu"
            className="absolute right-0 z-20 mt-1 w-64 rounded-card border border-paper-line bg-paper p-3 shadow-card"
          >
            <p className="truncate text-sm font-medium text-ink">
              {user.displayName ?? "—"}
            </p>
            <p className="truncate text-xs text-ink-muted">{user.email}</p>
            <div className="mt-2">
              <Badge tone={user.role === "admin" ? "positive" : "neutral"}>
                {user.role === "admin" ? "Administrator" : "Viewer"}
              </Badge>
            </div>
            <form action={signOutAction} className="mt-3 border-t border-paper-line pt-3">
              <button
                type="submit"
                className="w-full rounded-md px-2 py-1.5 text-left text-sm text-ink-muted hover:bg-paper-sunken hover:text-ink"
              >
                Sign out
              </button>
            </form>
          </div>
        </>
      ) : null}
    </div>
  );
}
