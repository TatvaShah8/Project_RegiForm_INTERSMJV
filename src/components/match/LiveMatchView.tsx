"use client";

import { lazy, Suspense, useSyncExternalStore, type ReactNode } from "react";
import { SectionErrorBoundary } from "@/components/common/ErrorBoundary";
import type { MatchCenterRecord } from "@/lib/match-scoring";

const Cricket = lazy(() => import("./CricketMatchView").then((view) => ({ default: view.CricketMatchView })));
const Chess = lazy(() => import("./ChessMatchView").then((view) => ({ default: view.ChessMatchView })));
const TugOfWar = lazy(() => import("./TugOfWarMatchView").then((view) => ({ default: view.TugOfWarMatchView })));
const Carrom = lazy(() => import("./CarromMatchView").then((view) => ({ default: view.CarromMatchView })));
const Football = lazy(() => import("./FootballMatchView").then((view) => ({ default: view.FootballMatchView })));
const Pickleball = lazy(() => import("./PickleballMatchView").then((view) => ({ default: view.PickleballMatchView })));
const Throwball = lazy(() => import("./ThrowballMatchView").then((view) => ({ default: view.ThrowballMatchView })));
const Racket = lazy(() => import("./RacketMatchView").then((view) => ({ default: view.RacketMatchView })));
const Volleyball = lazy(() => import("./VolleyballMatchView").then((view) => ({ default: view.VolleyballMatchView })));
const KhoKho = lazy(() => import("./KhoKhoMatchView").then((view) => ({ default: view.KhoKhoMatchView })));

const sportViews = {
  CHESS: Chess,
  "TUG OF WAR": TugOfWar,
  CARROM: Carrom,
  FOOTBALL: Football,
  "PICKLE BALL": Pickleball,
  "THROW BALL": Throwball,
  VOLLEYBALL: Volleyball,
  "KHO-KHO": KhoKho,
  "KHO KHO": KhoKho,
};

const subscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export function LiveMatchView({
  match,
  fallback,
}: {
  match: MatchCenterRecord;
  fallback: ReactNode;
}) {
  // Render the score into the initial document before attempting any sport bundle.
  const hydrated = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
  if (!hydrated) return fallback;

  const sport = match.sport.trim().toUpperCase();
  const SportView = sportViews[sport as keyof typeof sportViews] ?? Cricket;

  return (
    <SectionErrorBoundary key={match.matchKey} name="Match Center" fallback={fallback}>
      <Suspense fallback={fallback}>
        {sport === "TABLE TENNIS" || sport === "BADMINTON" ? (
          <Racket sportKey={sport} initialMatch={match} />
        ) : (
          <SportView initialMatch={match} />
        )}
      </Suspense>
    </SectionErrorBoundary>
  );
}
