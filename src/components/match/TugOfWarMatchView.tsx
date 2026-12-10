"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  Clock,
  MapPin,
  Radio,
  Tv,
  User,
  RefreshCw,
  Share2,
  Check,
  Trophy,
} from "lucide-react";
import { TournamentNav } from "@/components/navigation/TournamentNav";
import {
  computeTugOfWarTotals,
  teamShortCode,
  toEmbedStreamUrl,
  type MatchCenterRecord,
  type MatchPlayerEntry,
} from "@/lib/match-scoring";

export function TugOfWarMatchView({
  initialMatch,
}: {
  initialMatch: MatchCenterRecord;
}) {
  const [match, setMatch] = React.useState<MatchCenterRecord>(initialMatch);
  const [activeTeamTab, setActiveTeamTab] = React.useState<"team1" | "team2">(
    "team1"
  );
  const [refreshing, setRefreshing] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  const fetchLatest = React.useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch(
        `/api/matches/${match.division}/${encodeURIComponent(match.sport.toLowerCase())}/${encodeURIComponent(match.matchSlug)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        if (data?.match) setMatch(data.match);
      }
    } catch {
      // ignore transient error
    } finally {
      setRefreshing(false);
    }
  }, [match.division, match.matchSlug, match.sport]);

  React.useEffect(() => {
    const state = match.tugOfWar?.matchState ?? "upcoming";
    if (state !== "live" && state !== "toss") return;
    const poll = setInterval(fetchLatest, 6000);
    return () => clearInterval(poll);
  }, [fetchLatest, match.tugOfWar?.matchState]);

  const tug = match.tugOfWar ?? {
    matchState: "upcoming" as const,
    team1VerifiedPlayers: [],
    team2VerifiedPlayers: [],
    sets: [
      { setNo: 1 as const, status: "pending" as const, winner: "pending" as const, team1Playing: [], team2Playing: [] },
      { setNo: 2 as const, status: "pending" as const, winner: "pending" as const, team1Playing: [], team2Playing: [] },
      { setNo: 3 as const, status: "pending" as const, winner: "pending" as const, team1Playing: [], team2Playing: [] },
    ],
  };

  const { team1Sets, team2Sets } = computeTugOfWarTotals(tug.sets);
  const embedUrl = toEmbedStreamUrl(match.streamUrl);

  // Active set (live set, else latest completed set, else set 1)
  const activeSet =
    tug.sets.find((s) => s.status === "live") ??
    [...tug.sets].reverse().find((s) => s.status === "completed") ??
    tug.sets[0];

  const t1Playing = activeSet?.team1Playing ?? [];
  const t2Playing = activeSet?.team2Playing ?? [];

  const t1DisplayPlayers: MatchPlayerEntry[] =
    t1Playing.length > 0
      ? t1Playing
      : tug.team1VerifiedPlayers.length > 0
        ? tug.team1VerifiedPlayers
        : match.cricket.team1Players ?? [];
  const t2DisplayPlayers: MatchPlayerEntry[] =
    t2Playing.length > 0
      ? t2Playing
      : tug.team2VerifiedPlayers.length > 0
        ? tug.team2VerifiedPlayers
        : match.cricket.team2Players ?? [];

  const activePlayers =
    activeTeamTab === "team1" ? t1DisplayPlayers : t2DisplayPlayers;
  const activeVerified =
    activeTeamTab === "team1"
      ? tug.team1VerifiedPlayers
      : tug.team2VerifiedPlayers;
  const activePlayingCount =
    activeTeamTab === "team1" ? t1Playing.length : t2Playing.length;
  const activeTeamName =
    activeTeamTab === "team1" ? match.team1Name : match.team2Name;

  const activePlayingNames = new Set(activePlayers.map((p) => p.name));
  const activeSubs =
    activePlayingCount > 0
      ? activeVerified.filter((p) => !activePlayingNames.has(p.name))
      : [];

  let winnerBanner = "";
  if (tug.matchState === "completed") {
    if (team1Sets > team2Sets) {
      winnerBanner = `${match.team1Name} won ${team1Sets} – ${team2Sets}`;
    } else if (team2Sets > team1Sets) {
      winnerBanner = `${match.team2Name} won ${team2Sets} – ${team1Sets}`;
    }
  }

  const handleCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const handleWhatsAppShare = () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    const text = `Watch ${match.team1Name} vs ${match.team2Name} (Tug of War · Match ${match.matchNo}) live at SMJV Youth Festival 2026: ${url}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <div className="flex min-h-[100dvh] w-full flex-col">
      <TournamentNav
        activeNav="schedule"
        activeGender={match.division}
        showTabs={false}
      />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pb-16 pt-6 md:px-6">
        {/* Top Meta & Share */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <Link
            href={`/schedule/${match.division}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/70 px-3.5 py-1.5 font-mono text-xs font-bold text-fest-deep shadow-xs backdrop-blur-sm transition hover:bg-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to {match.division} schedule
          </Link>

          <div className="flex flex-wrap items-center gap-2 text-xs text-fest-label">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/75 px-2.5 py-1 font-mono font-semibold">
              <Calendar className="h-3.5 w-3.5 text-fest-orange" />
              {match.day} · {match.date}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/75 px-2.5 py-1 font-mono font-semibold">
              <Clock className="h-3.5 w-3.5 text-fest-orange" />
              {match.time}
            </span>
            {match.venue && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/75 px-2.5 py-1 font-mono font-semibold">
                <MapPin className="h-3.5 w-3.5 text-fest-orange" />
                {match.venue}
              </span>
            )}
            <button
              type="button"
              onClick={handleCopyShare}
              className="inline-flex items-center gap-1 rounded-full border border-white/80 bg-white/85 px-2.5 py-1 font-mono font-bold text-fest-deep shadow-2xs hover:bg-white"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Copied
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5 text-fest-orange" />
                  Copy Link
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleWhatsAppShare}
              className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 font-mono font-bold text-white shadow-2xs transition hover:bg-emerald-700"
            >
              WhatsApp
            </button>
          </div>
        </div>

        {/* 1. LIVE STREAM */}
        <section className="mb-5 overflow-hidden rounded-2xl border border-slate-800 bg-[#111317] shadow-xl">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Radio
                className={`h-4 w-4 ${
                  tug.matchState === "live"
                    ? "text-rose-500 animate-pulse"
                    : "text-amber-400"
                }`}
              />
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-white">
                TUG OF WAR · Match {match.matchNo} Live Stream
              </span>
            </div>
            <button
              type="button"
              onClick={fetchLatest}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[11px] text-slate-300 hover:bg-white/10"
            >
              <RefreshCw
                className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
          </div>

          {embedUrl ? (
            <div className="relative aspect-video w-full bg-black">
              <iframe
                src={embedUrl}
                title={`${match.team1Name} vs ${match.team2Name} Tug of War Live`}
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
          ) : (
            <div className="flex aspect-[16/7] w-full flex-col items-center justify-center bg-gradient-to-br from-[#171a21] to-[#0e1014] px-6 py-10 text-center">
              <Tv className="h-10 w-10 text-amber-400/80" />
              <p className="mt-3 font-display text-lg uppercase tracking-wide text-white">
                Live Stream Starting Soon
              </p>
              <p className="mt-1 max-w-md text-xs text-slate-400">
                {match.team1Name} vs {match.team2Name} (Best of 3 Sets · 8 Playing + 2 Subs)
              </p>
            </div>
          )}
        </section>

        {/* 2. BEST-OF-3 SETS SCOREBOARD */}
        <section className="mb-5 overflow-hidden rounded-2xl border border-slate-800 bg-[#1f2124] p-5 text-white shadow-xl md:px-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs text-slate-400">
              SMJV Youth Festival · GIRLS TUG OF WAR (Best of 3 Sets)
            </span>
            <span
              className={`rounded-md border px-2.5 py-0.5 font-mono text-xs font-bold uppercase ${
                tug.matchState === "live"
                  ? "border-rose-500/50 bg-rose-500/15 text-rose-400 animate-pulse"
                  : tug.matchState === "completed"
                    ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-300"
                    : "border-amber-400/40 bg-amber-400/10 text-amber-300"
              }`}
            >
              {tug.matchState}
            </span>
          </div>

          <div className="grid grid-cols-3 items-center gap-3">
            <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-amber-600 font-display text-sm font-bold text-white">
                {teamShortCode(match.team1Name)}
              </div>
              <div>
                <div className="text-2xl font-bold text-white md:text-3xl">
                  {team1Sets}
                </div>
                <div className="text-xs font-medium text-slate-300 md:text-sm">
                  {match.team1Name}
                </div>
              </div>
            </div>

            <div className="text-center font-mono text-xs uppercase tracking-widest text-slate-400">
              SETS
              <div className="mt-0.5 text-[10px] text-slate-500">Best of 3</div>
            </div>

            <div className="flex flex-col items-end gap-2 text-right sm:flex-row-reverse sm:items-center sm:gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-sky-700 font-display text-sm font-bold text-white">
                {teamShortCode(match.team2Name)}
              </div>
              <div>
                <div className="text-2xl font-bold text-white md:text-3xl">
                  {team2Sets}
                </div>
                <div className="text-xs font-medium text-slate-300 md:text-sm">
                  {match.team2Name}
                </div>
              </div>
            </div>
          </div>

          {tug.tossWinner && (
            <p className="mt-3 text-center text-xs text-slate-300">
              Toss: <strong>{tug.tossWinner}</strong>
              {tug.tossSideChoice ? ` chose ${tug.tossSideChoice.toUpperCase()} Side` : ""}
            </p>
          )}

          {winnerBanner && (
            <div className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-2 text-sm font-bold text-emerald-300">
              <Trophy className="h-4 w-4" />
              {winnerBanner}
            </div>
          )}

          {/* 3 Sets Breakdown */}
          <div className="mt-5 grid gap-3 border-t border-white/10 pt-4 md:grid-cols-3">
            {tug.sets.map((s) => {
              const winnerName =
                s.winner === "team1"
                  ? match.team1Name
                  : s.winner === "team2"
                    ? match.team2Name
                    : null;
              return (
                <div
                  key={s.setNo}
                  className="rounded-xl border border-white/10 bg-[#17191c] p-3"
                >
                  <div className="mb-1.5 flex items-center justify-between font-mono text-[11px]">
                    <span className="font-bold text-amber-300">SET {s.setNo}</span>
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                        s.status === "live"
                          ? "bg-rose-500/20 text-rose-300"
                          : s.status === "completed"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : s.status === "not_needed"
                              ? "bg-slate-700 text-slate-400"
                              : "bg-white/10 text-slate-300"
                      }`}
                    >
                      {s.status === "not_needed" ? "Not Needed" : s.status}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-white">
                    {winnerName ? `Winner: ${winnerName}` : s.status === "not_needed" ? "Match decided 2–0" : "In progress / Pending"}
                  </div>
                  {s.team1Side && (
                    <div className="mt-1 text-[11px] text-slate-400">
                      {teamShortCode(match.team1Name)}: {s.team1Side.toUpperCase()} ·{" "}
                      {teamShortCode(match.team2Name)}: {s.team1Side === "left" ? "RIGHT" : "LEFT"}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* 3. PLAYERS LINE-UP (8 Playing + 2 Subs) */}
        <section className="overflow-hidden rounded-2xl border border-slate-800 bg-[#1f2124] text-white shadow-xl">
          <div className="grid grid-cols-2 border-b border-white/10">
            <button
              type="button"
              onClick={() => setActiveTeamTab("team1")}
              className={`border-b-2 px-4 py-3.5 text-center text-sm font-semibold transition ${
                activeTeamTab === "team1"
                  ? "border-white text-white"
                  : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              {match.team1Name}
            </button>
            <button
              type="button"
              onClick={() => setActiveTeamTab("team2")}
              className={`border-b-2 px-4 py-3.5 text-center text-sm font-semibold transition ${
                activeTeamTab === "team2"
                  ? "border-white text-white"
                  : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              {match.team2Name}
            </button>
          </div>

          <div className="p-5 md:px-7">
            <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-white md:text-base">
                  {activeTeamName}{" "}
                  {activePlayingCount > 0
                    ? `Playing ${activePlayingCount} (Set ${activeSet?.setNo ?? 1})`
                    : "Squad"}
                </h2>
                <p className="text-[11px] text-slate-400">
                  {activePlayingCount > 0
                    ? "Active rope lineup verified by scorer"
                    : "Registered Tug of War squad (Playing 8 will lock when set starts)"}
                </p>
              </div>
              <span className="font-mono text-xs text-slate-400">
                {activePlayers.length} Player{activePlayers.length === 1 ? "" : "s"}
              </span>
            </div>

            {activePlayers.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-400">
                Players for {activeTeamName} will appear here.
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {activePlayers.map((player, idx) => (
                  <div
                    key={`${player.name}-${idx}`}
                    className="flex items-center gap-3.5 py-3"
                  >
                    {player.photoUrl ? (
                      <img
                        src={player.photoUrl}
                        alt={player.name}
                        className="h-11 w-11 shrink-0 rounded-full border border-white/15 object-cover bg-slate-700"
                      />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#303338] text-slate-400">
                        <User className="h-5 w-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-white md:text-base">
                          {player.name}
                        </span>
                        {typeof player.jerseyNumber === "number" && (
                          <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                            #{player.jerseyNumber}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400">
                        {activePlayingCount > 0 ? "Playing on Rope" : player.role || "Squad Player"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeSubs.length > 0 && (
              <div className="mt-5 border-t border-white/10 pt-4">
                <h3 className="mb-2 font-mono text-xs font-bold uppercase text-slate-400">
                  Substitutes ({activeSubs.length})
                </h3>
                <div className="flex flex-wrap gap-2">
                  {activeSubs.map((sub, i) => (
                    <span
                      key={`${sub.name}-${i}`}
                      className="rounded-lg border border-white/10 bg-[#17191c] px-2.5 py-1 text-xs text-slate-300"
                    >
                      {sub.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
