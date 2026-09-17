"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { MASTER_DATA_TABS } from "@/lib/nav";

export function MasterDataTabs() {
  const pathname = usePathname();

  return (
    <div className="mb-6 -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <nav className="flex min-w-max gap-1 border-b border-paper-line">
        {MASTER_DATA_TABS.map((tab) => {
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={clsx(
                "-mb-px border-b-2 px-3 py-2.5 text-sm transition-colors",
                active
                  ? "border-accent font-medium text-accent"
                  : "border-transparent text-ink-muted hover:text-ink",
              )}
            >
              {tab.label}
              {tab.phase > 1 ? (
                <span className="ml-1.5 text-[10px] text-ink-faint">P{tab.phase}</span>
              ) : null}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
