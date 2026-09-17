"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * Filters live in the URL so a filtered list can be linked to and survives a
 * refresh — the same rule the global filter bar follows in Phase 3.
 */
export function ItemFilters({
  brands,
}: {
  brands: { id: string; name: string }[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [q, setQ] = useState(searchParams.get("q") ?? "");
  const firstRender = useRef(true);

  const apply = (patch: Record<string, string>) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    next.delete("page");
    router.replace(`?${next.toString()}`, { scroll: false });
  };

  // Debounce the search box: one navigation per pause, not per keystroke.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const timer = setTimeout(() => apply({ q }), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="sm:w-72">
        <label htmlFor="item-search" className="sr-only">
          Search items
        </label>
        <input
          id="item-search"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by item name or code"
          className="field-input"
        />
      </div>

      <div className="sm:w-56">
        <label htmlFor="item-brand" className="sr-only">
          Filter by brand
        </label>
        <select
          id="item-brand"
          className="field-input"
          defaultValue={searchParams.get("brand") ?? ""}
          onChange={(e) => apply({ brand: e.target.value })}
        >
          <option value="">All brands</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>

      <div className="sm:w-44">
        <label htmlFor="item-status" className="sr-only">
          Filter by status
        </label>
        <select
          id="item-status"
          className="field-input"
          defaultValue={searchParams.get("status") ?? ""}
          onChange={(e) => apply({ status: e.target.value })}
        >
          <option value="">Active and inactive</option>
          <option value="active">Active only</option>
          <option value="inactive">Inactive only</option>
        </select>
      </div>
    </div>
  );
}
