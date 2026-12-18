"use client";
import * as React from "react";
import { useRouter } from "next/navigation";

/** Re-reads the page while it is on screen, so changes made by colleagues appear without reloading. */
export function AutoRefresh({ seconds = 15 }: { seconds?: number }) {
  const router = useRouter();
  React.useEffect(() => {
    const id = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds]);
  return null;
}
