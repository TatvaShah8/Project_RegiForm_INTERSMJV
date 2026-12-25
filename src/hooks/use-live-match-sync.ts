"use client";

import * as React from "react";
import type { MatchCenterRecord } from "@/lib/match-scoring";

/**
 * Shared live-sync hook for every sport's public MatchView.
 * Polls `/api/matches/...` even while `upcoming` so the page updates
 * automatically as soon as the scorer starts or updates the match.
 */
export function useLiveMatchSync(
  initialMatch: MatchCenterRecord,
  matchState?: string
) {
  const [match, setMatch] = React.useState<MatchCenterRecord>(initialMatch);
  const [refreshing, setRefreshing] = React.useState(false);

  const inFlight = React.useRef(false);
  const fetchLatest = React.useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setRefreshing(true);
    try {
      const res = await fetch(
        `/api/matches/${match.division}/${encodeURIComponent(
          match.sport.toLowerCase()
        )}/${encodeURIComponent(match.matchSlug)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        if (data?.match) setMatch(data.match);
      }
    } catch {
      // ignore transient network errors
    } finally {
      inFlight.current = false;
      setRefreshing(false);
    }
  }, [match.division, match.matchSlug, match.sport]);

  React.useEffect(() => {
    const intervalMs = matchState === "completed" ? 15000 : 3000;
    const poll = setInterval(() => {
      if (typeof document === "undefined" || document.visibilityState === "visible") {
        void fetchLatest();
      }
    }, intervalMs);

    const onFocusOrVisible = () => {
      if (typeof document === "undefined" || document.visibilityState === "visible") {
        void fetchLatest();
      }
    };
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);

    return () => {
      clearInterval(poll);
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
    };
  }, [fetchLatest, matchState]);

  return { match, setMatch, refreshing, fetchLatest };
}
