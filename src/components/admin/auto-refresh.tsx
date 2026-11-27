"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Re-fetches server data while the tab is visible, so new messages appear without reloading. */
export function AutoRefresh({ intervalMs = 10_000 }: { intervalMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [router, intervalMs]);
  return null;
}
