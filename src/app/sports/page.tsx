"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { NewUiShell } from "@/components/new-ui/NewUiShell";
import { SportsView, SportDetailView } from "@/components/new-ui/pages/SportsView";
import { useAppState } from "@/components/new-ui/useAppState";
import type { SportId } from "@/data/new-ui/schedule";

function SportsRouterInner() {
  const params = useSearchParams();
  const sport = params.get("sport") as SportId | null;
  const { setSelectedSport } = useAppState();

  React.useEffect(() => {
    if (sport) setSelectedSport(sport);
  }, [setSelectedSport, sport]);

  return sport ? <SportDetailView /> : <SportsView />;
}

export default function SportsPage() {
  return (
    <NewUiShell>
      <React.Suspense fallback={null}>
        <SportsRouterInner />
      </React.Suspense>
    </NewUiShell>
  );
}
