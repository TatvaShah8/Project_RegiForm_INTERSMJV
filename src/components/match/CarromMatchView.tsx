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
import { NewUiShell } from "@/components/new-ui/NewUiShell";
import { useLiveMatchSync } from "@/hooks/use-live-match-sync";
import { TEAM_COLORS } from "@/lib/schedule";
import {
  buildDefaultCarromRounds,
  computeCarromTotals,
  getCarromGamePlayers,
  normalizeCarromRounds,
  teamShortCode,
  toEmbedStreamUrl,
  type CarromRoundEntry,
  type MatchCenterRecord,
  type MatchPlayerEntry,
} from "@/lib/match-scoring";

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function CarromMatchView({
  initialMatch,
}: {
  initialMatch: MatchCenterRecord;
}) {
  const { match, refreshing, fetchLatest } = useLiveMatchSync(
    initialMatch,
    initialMatch.carrom?.matchState
  );
  const [activeTeamTab, setActiveTeamTab] = React.useState<"team1" | "team2">(
    "team1"
  );
  const [copied, setCopied] = React.useState(false);
  const [nowMs, setNowMs] = React.useState<number | null>(null);

  const carrom = match.carrom ?? {
    matchState: "upcoming" as const,
    team1VerifiedPlayers: [],
    team2VerifiedPlayers: [],
    rounds: buildDefaultCarromRounds(),
  };

  const rounds = normalizeCarromRounds(carrom.rounds);
  const anyRunning = rounds.some((r) => r.clockStatus === "running");
  React.useEffect(() => {
    setNowMs(Date.now());
    if (!anyRunning) return;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [anyRunning]);

  const getRoundRemaining = (r: CarromRoundEntry) => {
    if (r.clockStatus === "running" && r.clockStartedAt) {
      const base = r.clockRemainingSec ?? r.clockDurationSec ?? 600;
      if (nowMs === null) return base;
      const elapsed = Math.max(
        0,
        Math.floor((nowMs - new Date(r.clockStartedAt).getTime()) / 1000)
      );
      return Math.max(0, base - elapsed);
    }
    if (r.clockStatus === "finished") return 0;
    return r.clockRemainingSec ?? r.clockDurationSec ?? 600;
  };

  const { team1Games, team2Games, team1Sets, team2Sets, games } =
    computeCarromTotals(rounds);
  const color1 = TEAM_COLORS[match.team1Name] ?? "#B45309";
  const color2 = TEAM_COLORS[match.team2Name] ?? "#1D4ED8";
  const embedUrl = toEmbedStreamUrl(match.streamUrl);

  const liveRound =
    rounds.find((r) => r.status === "live" || r.clockStatus === "running") ??
    rounds.find((r) => r.status === "pending");

  const t1Players: MatchPlayerEntry[] = carrom.team1VerifiedPlayers;
  const t2Players: MatchPlayerEntry[] = carrom.team2VerifiedPlayers;

  const activePlayers = activeTeamTab === "team1" ? t1Players : t2Players;
  const activeTeamName =
    activeTeamTab === "team1" ? match.team1Name : match.team2Name;

  let winnerBanner = "";
  if (carrom.matchState === "completed") {
    if (team1Games > team2Games) {
      winnerBanner = `${match.team1Name} won ${team1Games} – ${team2Games}`;
    } else if (team2Games > team1Games) {
      winnerBanner = `${match.team2Name} won ${team2Games} – ${team1Games}`;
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
    const text = `Watch ${match.team1Name} vs ${match.team2Name} (Carrom · Match ${match.matchNo}) live at SMJV Youth Festival 2026: ${url}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <NewUiShell initialCategory={match.division === "girls" ? "girls" : "boys"} hideFooter>
      <div className="mx-auto w-full max-w-4xl flex-1 px-4 pb-16 pt-6 md:px-6">
        {/* Top Meta & Share */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <Link
            href={`/schedule/${match.division}`}
            className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold shadow-xs transition hover:opacity-80 no-underline" style={{ borderColor: "var(--line)", background: "var(--card)", color: "var(--ink)", textDecoration: "none" }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to {match.division} schedule
          </Link>

          <div className="flex flex-wrap items-center gap-2 text-xs text-fest-label">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--card)] px-3 py-1 font-semibold text-[var(--ink)]">
              <Calendar className="h-3.5 w-3.5 text-[var(--maroon)]" />
              {match.day} · {match.date}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--card)] px-3 py-1 font-semibold text-[var(--ink)]">
              <Clock className="h-3.5 w-3.5 text-[var(--maroon)]" />
              {match.time}
            </span>
            {match.venue && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--card)] px-3 py-1 font-semibold text-[var(--ink)]">
                <MapPin className="h-3.5 w-3.5 text-[var(--maroon)]" />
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
                  <Share2 className="h-3.5 w-3.5 text-[var(--maroon)]" />
                  Copy Link
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleWhatsAppShare}
              className="inline-flex items-center gap-1 rounded-full bg-[#25D366] px-3 py-1 font-bold text-white shadow-2xs transition hover:bg-[#1ebe5d]"
            >
              WhatsApp
            </button>
          </div>
        </div>

        {/* 1. LIVE STREAM */}
        <section className="mb-5 overflow-hidden rounded-[18px] border border-[rgba(246,238,221,0.14)] bg-[#1B0F11] shadow-[0_14px_34px_rgba(27,15,17,0.14)]">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Radio
                className={`h-4 w-4 ${
                  carrom.matchState === "live"
                    ? "text-rose-500 animate-pulse"
                    : "text-amber-400"
                }`}
              />
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-white">
                CARROM · Match {match.matchNo} Live Stream
              </span>
            </div>
            <button
              type="button"
              onClick={fetchLatest}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(246,238,221,0.22)] bg-[rgba(246,238,221,0.10)] px-2.5 py-1 text-[11px] font-bold text-[#F6EEDD] hover:bg-[rgba(246,238,221,0.18)]"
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
                title={`${match.team1Name} vs ${match.team2Name} Carrom Live`}
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
          ) : (
            <div className="flex aspect-[16/7] w-full flex-col items-center justify-center bg-[radial-gradient(circle_at_50%_35%,rgba(142,31,39,0.28),rgba(27,15,17,0.96)_72%)] px-6 py-10 text-center">
              <Tv className="h-10 w-10 text-amber-400/80" />
              <p className="mt-3 font-display text-lg uppercase tracking-wide text-white">
                Live Stream Starting Soon
              </p>
              <p className="mt-1 max-w-md text-xs text-slate-400">
                {match.team1Name} vs {match.team2Name} (S–D–S · 3 Games × 3 Sets × 10 Min)
              </p>
            </div>
          )}
        </section>

        {/* 2. BEST-OF-3 ROUNDS SCOREBOARD */}
        <section className="mb-5 overflow-hidden rounded-2xl border border-slate-800 bg-[#1f2124] p-5 text-white shadow-xl md:px-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs text-slate-400">
              SMJV Youth Festival · {match.division.toUpperCase()} CARROM (S–D–S)
            </span>
            <div className="flex items-center gap-2">
              {liveRound && (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-sky-400/30 bg-sky-500/10 px-2.5 py-0.5 font-mono text-xs font-bold text-sky-300">
                  <Timer className="h-3.5 w-3.5" />
                  G{liveRound.gameNo ?? 1}·S{liveRound.subSetNo ?? 1}: {formatClock(getRoundRemaining(liveRound))}
                </span>
              )}
              <span
                className={`rounded-md border px-2.5 py-0.5 font-mono text-xs font-bold uppercase ${
                  carrom.matchState === "live"
                    ? "border-rose-500/50 bg-rose-500/15 text-rose-400 animate-pulse"
                    : carrom.matchState === "completed"
                      ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-300"
                      : "border-amber-400/40 bg-amber-400/10 text-amber-300"
                }`}
              >
                {carrom.matchState}
              </span>
            </div>
          </div>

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
                  {team1Games}
                </div>
                <div className="text-xs font-medium text-slate-300 md:text-sm">
                  {match.team1Name}
                </div>
              </div>
            </div>

            <div className="text-center font-mono text-xs uppercase tracking-widest text-slate-400">
              GAMES
              <div className="mt-0.5 text-[10px] text-slate-500">
                Best of 3 (S–D–S) · Sets: {team1Sets}–{team2Sets}
              </div>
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
                  {team2Games}
                </div>
                <div className="text-xs font-medium text-slate-300 md:text-sm">
                  {match.team2Name}
                </div>
              </div>
            </div>
          </div>

          {carrom.tossWinner && (
            <p className="mt-3 text-center text-xs text-slate-300">
              Toss: <strong>{carrom.tossWinner}</strong>
              {carrom.tossDecision ? ` (${carrom.tossDecision})` : ""}
            </p>
          )}

          {winnerBanner && (
            <div className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-2 text-sm font-bold text-emerald-300">
              <Trophy className="h-4 w-4" />
              {winnerBanner}
            </div>
          )}

          {/* 3 Games × 3 Sets Breakdown */}
          <div className="mt-5 grid gap-3 border-t border-white/10 pt-4 md:grid-cols-3">
            {([0, 1, 2] as const).map((gIdx) => {
              const gSummary = games[gIdx];
              const gFmt = gIdx === 1 ? "Doubles" : "Singles";
              const gRounds = rounds.slice(gIdx * 3, gIdx * 3 + 3);
              const p1 =
                getCarromGamePlayers(rounds, "team1", gIdx)
                  .map((p) => p.name)
                  .join(" & ") || "TBD";
              const p2 =
                getCarromGamePlayers(rounds, "team2", gIdx)
                  .map((p) => p.name)
                  .join(" & ") || "TBD";
              const gameWinnerName =
                gSummary?.winner === "team1"
                  ? match.team1Name
                  : gSummary?.winner === "team2"
                    ? match.team2Name
                    : null;

              return (
                <div
                  key={gIdx}
                  className="rounded-xl border border-white/10 bg-[#17191c] p-3"
                >
                  <div className="mb-1.5 flex items-center justify-between font-mono text-[11px]">
                    <span className="font-bold text-amber-300">
                      GAME {gIdx + 1} ({gFmt})
                    </span>
                    <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-bold text-sky-300">
                      Sets: {gSummary?.team1Sets ?? 0}–{gSummary?.team2Sets ?? 0}
                    </span>
                  </div>

                  <div className="space-y-1 text-xs text-slate-300">
                    <div className="truncate">
                      <span className="text-slate-400">{teamShortCode(match.team1Name)}:</span>{" "}
                      <strong className="text-white">{p1}</strong>
                    </div>
                    <div className="truncate">
                      <span className="text-slate-400">{teamShortCode(match.team2Name)}:</span>{" "}
                      <strong className="text-white">{p2}</strong>
                    </div>
                  </div>

                  <div className="mt-2.5 space-y-1 border-t border-white/10 pt-2">
                    {gRounds.map((r, sIdx) => {
                      const setWinnerCode =
                        r.winner === "team1"
                          ? teamShortCode(match.team1Name)
                          : r.winner === "team2"
                            ? teamShortCode(match.team2Name)
                            : null;
                      return (
                        <div
                          key={r.roundNo}
                          className="flex items-center justify-between rounded bg-white/5 px-2 py-1 font-mono text-[10px]"
                        >
                          <span className="text-slate-300">
                            Set {sIdx + 1}
                            {typeof r.loserCoinsLeft === "number"
                              ? ` (${r.loserCoinsLeft} coins left)`
                              : typeof r.team1Score === "number" ||
                                  typeof r.team2Score === "number"
                                ? ` (${r.team1Score ?? 0}–${r.team2Score ?? 0})`
                                : ""}
                          </span>
                          <span
                            className={
                              setWinnerCode
                                ? "font-bold text-emerald-300"
                                : r.status === "not_needed"
                                  ? "text-slate-500"
                                  : "text-sky-300"
                            }
                          >
                            {setWinnerCode
                              ? `${setWinnerCode} Won`
                              : r.status === "not_needed"
                                ? "Not Needed"
                                : formatClock(getRoundRemaining(r))}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-2 text-[11px] font-semibold text-emerald-300">
                    {gameWinnerName
                      ? `Game Winner: ${gameWinnerName}`
                      : gRounds.every((r) => r.status === "not_needed")
                        ? "Match decided 2–0"
                        : gRounds.some((r) => r.status === "live")
                          ? "In progress"
                          : "Upcoming"}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 3. PLAYERS LINE-UP */}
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
              <h2 className="text-sm font-semibold text-white md:text-base">
                {activeTeamName} Carrom Squad
              </h2>
              <span className="font-mono text-xs text-slate-400">
                {activePlayers.length} Player{activePlayers.length === 1 ? "" : "s"}
              </span>
            </div>

            {activePlayers.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-400">
                Squad line-up for {activeTeamName} will appear here.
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
                        {player.role || "Carrom Player"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </NewUiShell>
  );
}
