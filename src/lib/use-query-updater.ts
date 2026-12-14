"use client";
import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/**
 * Filters, sorting, tabs and pages live in the URL so they survive a refresh and can be shared.
 * `update` merges changes into the current query string; changing anything except `page` goes back to page 1.
 */
export function useQueryUpdater() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = React.useTransition();

  const update = React.useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(params.toString());
      for (const [key, value] of Object.entries(patch)) {
        if (value === null || value === "") next.delete(key);
        else next.set(key, value);
      }
      if (!("page" in patch)) next.delete("page");
      const qs = next.toString();
      startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
    },
    [params, pathname, router],
  );

  return { update, pending, params };
}
