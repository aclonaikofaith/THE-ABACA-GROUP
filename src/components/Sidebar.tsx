"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import clsx from "clsx";
import { NAV } from "@/lib/nav";
import type { AppRole } from "@/lib/auth";

function isActive(pathname: string, href: string) {
  // Master Data points at its first tab, so match the section, not the exact URL.
  const section = href.split("/").filter(Boolean)[0];
  return pathname === href || pathname.startsWith(`/${section}/`);
}

function NavLinks({ role, onNavigate }: { role: AppRole; onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav className="space-y-6">
      {NAV.map((section) => {
        const items = section.items.filter((i) => !i.adminOnly || role === "admin");
        if (items.length === 0) return null;

        return (
          <div key={section.label}>
            <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
              {section.label}
            </p>
            <ul className="mt-2 space-y-0.5">
              {items.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={clsx(
                        "block rounded-md px-3 py-2 text-sm transition-colors",
                        active
                          ? "bg-accent-soft font-medium text-accent"
                          : "text-ink-muted hover:bg-paper-sunken hover:text-ink",
                      )}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

export function Sidebar({ role }: { role: AppRole }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      {/* Mobile trigger — management checks dashboards on a phone (§7). */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        className="rounded-md border border-paper-line bg-paper p-2 text-ink-muted lg:hidden"
        aria-label="Open navigation"
      >
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
          <path
            d="M2.5 4.5h13M2.5 9h13M2.5 13.5h13"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </button>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-ink/20"
            onClick={() => setMobileOpen(false)}
            aria-hidden
          />
          <div className="relative h-full w-72 max-w-[85%] overflow-y-auto border-r border-paper-line bg-paper px-3 py-5">
            <div className="mb-6 flex items-center justify-between px-3">
              <span className="text-sm font-semibold tracking-tight">TAG</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="text-sm text-ink-muted"
                aria-label="Close navigation"
              >
                Close
              </button>
            </div>
            <NavLinks role={role} onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      ) : null}

      <aside className="hidden w-60 shrink-0 border-r border-paper-line bg-paper lg:block">
        <div className="sticky top-0 flex h-screen flex-col px-3 py-5">
          <Link href="/dashboard" className="mb-7 block px-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-faint">
              The Abaca Group
            </p>
            <p className="text-sm font-semibold tracking-tight text-ink">
              Sales Intelligence
            </p>
          </Link>
          <div className="flex-1 overflow-y-auto">
            <NavLinks role={role} />
          </div>
        </div>
      </aside>
    </>
  );
}
