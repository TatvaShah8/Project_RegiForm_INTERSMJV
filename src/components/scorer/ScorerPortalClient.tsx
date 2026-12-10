"use client";

import * as React from "react";
import dynamic from "next/dynamic";

const MatchScorerDashboard = dynamic(
  () =>
    import("@/components/scorer/MatchScorerDashboard").then(
      (mod) => mod.MatchScorerDashboard
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[100dvh] w-full flex-col items-center justify-center bg-fest-bg p-6">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-fest-orange border-t-transparent" />
        <p className="mt-3 font-mono text-xs uppercase tracking-widest text-fest-label">
          Loading Match Scorer...
        </p>
      </div>
    ),
  }
);

export function ScorerPortalClient() {
  return <MatchScorerDashboard />;
}
