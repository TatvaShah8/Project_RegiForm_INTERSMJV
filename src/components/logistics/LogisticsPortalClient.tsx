"use client";

import * as React from "react";
import dynamic from "next/dynamic";

const LogisticsDashboardClient = dynamic(
  () =>
    import("@/components/logistics/LogisticsDashboardClient").then(
      (mod) => mod.LogisticsDashboardClient
    ),
  {
    ssr: false,
    loading: () => (
      <div
        className="flex min-h-[100dvh] w-full flex-col items-center justify-center p-6"
        style={{ background: "var(--cream, #F6EEDD)" }}
      >
        <div
          className="h-9 w-9 animate-spin rounded-full border-2 border-t-transparent"
          style={{ borderColor: "var(--maroon, #8E1F27)", borderTopColor: "transparent" }}
        />
        <p className="mt-3 text-xs font-bold uppercase tracking-widest" style={{ color: "var(--muted, #6F6258)" }}>
          Loading Transport &amp; Accommodation Portal...
        </p>
      </div>
    ),
  }
);

export function LogisticsPortalClient() {
  return <LogisticsDashboardClient />;
}
