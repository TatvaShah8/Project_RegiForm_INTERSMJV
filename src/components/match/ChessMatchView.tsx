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
  Timer,
} from "lucide-react";
import { TournamentNav } from "@/components/navigation/TournamentNav";
import { TEAM_COLORS } from "@/lib/schedule";
import {
  computeChessTotals,
  teamShortCode,
  toEmbedStreamUrl,
  type MatchCenterRecord,
  type MatchPlayerEntry,
} from "@/lib/match-scoring";

function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function ChessMatchView({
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
  const [nowMs, setNowMs] = React.useState(() => Date.now());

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
    const state = match.chess?.matchState ?? "upcoming";
    if (state !== "live") return;
    const poll = setInterval(fetchLatest, 6000);
    return () => clearInterval(poll);
  }, [fetchLatest, match.chess?.matchState]);

  React.useEffect(() => {
    if (match.chess?.clockStatus !== "running") return;
    const tick = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [match.chess?.clockStatus]);

  const chess = match.chess ?? {
    matchState: "upcoming" as const,
    clockDurationSec: 1200,
    clockStatus: "idle" as const,
    clockRemainingSec: 1200,
    team1VerifiedPlayers: [],
    team2VerifiedPlayers: [],
    boards: [
      { boardNo: 1 as const, whiteSide: "none" as const, result: "pending" as const },
      { boardNo: 2 as const, whiteSide: "none" as const, result: "pending" as const },
      { boardNo: 3 as const, whiteSide: "none" as const, result: "pending" as const },
    ],
  };

  let remainingSec = chess.clockRemainingSec ?? chess.clockDurationSec ?? 1200;
  if (chess.clockStatus === "running" && chess.clockStartedAt) {
    const startedMs = new Date(chess.clockStartedAt).getTime();
    const baseSec = chess.clockRemainingSec ?? chess.clockDurationSec ?? 1200;
    const elapsedSec = Math.max(0, Math.floor((nowMs - startedMs) / 1000));
    remainingSec = Math.max(0, baseSec - elapsedSec);
  } else if (chess.clockStatus === "finished") {
    remainingSec = 0;
  }

  const { team1Points, team2Points } = computeChessTotals(chess.boards);
  const color1 = TEAM_COLORS[match.team1Name] ?? "#B45309";
  const color2 = TEAM_COLORS[match.team2Name] ?? "#1D4ED8";
  const embedUrl = toEmbedStreamUrl(match.streamUrl);

  // Smart 5 -> 3 players rule:
  // 1. Once board players are selected by the scorer, show ONLY the selected Playing 3.
  // 2. Otherwise if verified players are scanned, show those scanned players.
  // 3. Before scanning, show all 5 registered squad players.
  const t1BoardPlayers = chess.boards
    .map((b) =>
      b.team1Player ? { ...b.team1Player, role: `Board ${b.boardNo}` } : null
    )
    .filter((p): p is MatchPlayerEntry => p !== null);
  const t2BoardPlayers = chess.boards
    .map((b) =>
      b.team2Player ? { ...b.team2Player, role: `Board ${b.boardNo}` } : null
    )
    .filter((p): p is MatchPlayerEntry => p !== null);

  const t1DisplayPlayers: MatchPlayerEntry[] =
    t1BoardPlayers.length > 0
      ? t1BoardPlayers
      : chess.team1VerifiedPlayers.length > 0
        ? chess.team1VerifiedPlayers
        : match.cricket.team1Players ?? [];
  const t2DisplayPlayers: MatchPlayerEntry[] =
    t2BoardPlayers.length > 0
      ? t2BoardPlayers
      : chess.team2VerifiedPlayers.length > 0
        ? chess.team2VerifiedPlayers
        : match.cricket.team2Players ?? [];

  const activePlayers =
    activeTeamTab === "team1" ? t1DisplayPlayers : t2DisplayPlayers;
  const activeTeamName =
    activeTeamTab === "team1" ? match.team1Name : match.team2Name;
  const activeIsVerified =
    activeTeamTab === "team1"
      ? t1BoardPlayers.length > 0 || chess.team1VerifiedPlayers.length > 0
      : t2BoardPlayers.length > 0 || chess.team2VerifiedPlayers.length > 0;

  let winnerBanner = "";
  if (chess.matchState === "completed") {
    if (team1Points > team2Points) {
      winnerBanner = `${match.team1Name} won ${team1Points} – ${team2Points}`;
    } else if (team2Points > team1Points) {
      winnerBanner = `${match.team2Name} won ${team2Points} – ${team1Points}`;
    } else {
      winnerBanner = `Match Tied ${team1Points} – ${team2Points}`;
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
    const text = `Watch ${match.team1Name} vs ${match.team2Name} (${match.sport} · Match ${match.matchNo}) live at SMJV Youth Festival 2026: ${url}`;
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
                  chess.matchState === "live"
                    ? "text-rose-500 animate-pulse"
                    : "text-amber-400"
                }`}
              />
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-white">
                CHESS · Match {match.matchNo} Live Stream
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
                title={`${match.team1Name} vs ${match.team2Name} Chess Live`}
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
                {match.team1Name} vs {match.team2Name} (3-Board Chess Tie · 20 Min Match Clock)
              </p>
            </div>
          )}
        </section>

        {/* 2. GOOGLE-STYLE CHESS SCOREBOARD & 20-MINUTE CLOCK */}
        <section className="mb-5 overflow-hidden rounded-2xl border border-slate-800 bg-[#1f2124] p-5 text-white shadow-xl md:px-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs text-slate-400">
              SMJV Youth Festival · {match.division.toUpperCase()} CHESS (3 Boards)
            </span>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-sky-400/30 bg-sky-500/10 px-2.5 py-0.5 font-mono text-xs font-bold text-sky-300">
                <Timer className="h-3.5 w-3.5" />
                {chess.clockStatus === "running"
                  ? `Time Left: ${formatClock(remainingSec)}`
                  : chess.clockStatus === "paused"
                    ? `Paused: ${formatClock(remainingSec)}`
                    : chess.clockStatus === "finished"
                      ? "Clock: 00:00"
                      : "Clock: 20:00"}
              </span>
              <span
                className={`rounded-md border px-2.5 py-0.5 font-mono text-xs font-bold uppercase ${
                  chess.matchState === "live"
                    ? "border-rose-500/50 bg-rose-500/15 text-rose-400 animate-pulse"
                    : chess.matchState === "completed"
                      ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-300"
                      : "border-amber-400/40 bg-amber-400/10 text-amber-300"
                }`}
              >
                {chess.matchState}
              </span>
            </div>
          </div>

          {/* Main Score Row */}
          <div className="grid grid-cols-3 items-center gap-3">
            <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-3">
              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/20 font-display text-sm font-bold text-white"
                style={{ backgroundColor: color1 }}
              >
                {teamShortCode(match.team1Name)}
              </div>
              <div>
                <div className="text-2xl font-bold text-white md:text-3xl">
                  {team1Points}
                </div>
                <div className="text-xs font-medium text-slate-300 md:text-sm">
                  {match.team1Name}
                </div>
              </div>
            </div>

            <div className="text-center font-mono text-xs uppercase tracking-widest text-slate-400">
              VS
              <div className="mt-0.5 text-[10px] text-slate-500">Out of 3.0</div>
            </div>

            <div className="flex flex-col items-end gap-2 text-right sm:flex-row-reverse sm:items-center sm:gap-3">
              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/20 font-display text-sm font-bold text-white"
                style={{ backgroundColor: color2 }}
              >
                {teamShortCode(match.team2Name)}
              </div>
              <div>
                <div className="text-2xl font-bold text-white md:text-3xl">
                  {team2Points}
                </div>
                <div className="text-xs font-medium text-slate-300 md:text-sm">
                  {match.team2Name}
                </div>
              </div>
            </div>
          </div>

          {winnerBanner && (
            <div className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-2 text-sm font-bold text-emerald-300">
              <Trophy className="h-4 w-4" />
              {winnerBanner}
            </div>
          )}

          {chess.summaryNote && (
            <p className="mt-2 text-center text-xs text-amber-300">
              {chess.summaryNote}
            </p>
          )}

          {/* 3 Boards Breakdown */}
          <div className="mt-5 grid gap-3 border-t border-white/10 pt-4 md:grid-cols-3">
            {chess.boards.map((board) => {
              const p1 = board.team1Player?.name || "TBD";
              const p2 = board.team2Player?.name || "TBD";
              const pts =
                board.result === "team1"
                  ? "1 – 0"
                  : board.result === "team2"
                    ? "0 – 1"
                    : board.result === "draw"
                      ? "½ – ½"
                      : "Playing";
              return (
                <div
                  key={board.boardNo}
                  className="rounded-xl border border-white/10 bg-[#17191c] p-3"
                >
                  <div className="mb-2 flex items-center justify-between font-mono text-[11px]">
                    <span className="font-bold text-amber-300">
                      BOARD {board.boardNo}
                    </span>
                    <span className="rounded bg-white/10 px-2 py-0.5 font-bold text-white">
                      {pts}
                    </span>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-slate-200">
                        {p1}
                      </span>
                      {board.whiteSide !== "none" && (
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                            board.whiteSide === "team1"
                              ? "bg-white text-slate-900"
                              : "bg-slate-700 text-slate-200"
                          }`}
                        >
                          {board.whiteSide === "team1" ? "White" : "Black"}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-slate-200">
                        {p2}
                      </span>
                      {board.whiteSide !== "none" && (
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                            board.whiteSide === "team2"
                              ? "bg-white text-slate-900"
                              : "bg-slate-700 text-slate-200"
                          }`}
                        >
                          {board.whiteSide === "team2" ? "White" : "Black"}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 3. PLAYERS LINE-UP (All 5 before scan, Playing 3 after scan) */}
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
                  {activeTeamName} {activeIsVerified ? "Playing 3" : "Squad"}
                </h2>
                <p className="text-[11px] text-slate-400">
                  {activeIsVerified
                    ? "Verified at board by scorer pass scan"
                    : "Full registered squad (Playing 3 will lock after pass scan)"}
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
                        {player.role || "Chess Player"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
