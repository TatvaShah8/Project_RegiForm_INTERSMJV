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
  teamShortCode,
  toEmbedStreamUrl,
  type MatchCenterRecord,
  type MatchPlayerEntry,
} from "@/lib/match-scoring";

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function FootballMatchView({
  initialMatch,
}: {
  initialMatch: MatchCenterRecord;
}) {
  const { match, refreshing, fetchLatest } = useLiveMatchSync(
    initialMatch,
    initialMatch.football?.matchState
  );
  const [activeTeamTab, setActiveTeamTab] = React.useState<"team1" | "team2">(
    "team1"
  );
  const [copied, setCopied] = React.useState(false);
  const [nowMs, setNowMs] = React.useState<number | null>(null);

  const fb = match.football ?? {
    matchState: "upcoming" as const,
    halfDurationSec: 1200,
    currentHalf: 1 as const,
    clockStatus: "idle" as const,
    clockRemainingSec: 1200,
    team1Score: 0,
    team2Score: 0,
    team1Half1: 0,
    team1Half2: 0,
    team2Half1: 0,
    team2Half2: 0,
    events: [],
    penaltiesActive: false,
    penaltyKicks: [],
    team1Penalties: 0,
    team2Penalties: 0,
    team1VerifiedPlayers: [],
    team2VerifiedPlayers: [],
    team1Playing: [],
    team2Playing: [],
  };

  React.useEffect(() => {
    setNowMs(Date.now());
    if (fb.clockStatus !== "running") return;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [fb.clockStatus]);

  const remainingSec = React.useMemo(() => {
    if (fb.clockStatus === "running" && fb.clockStartedAt) {
      const base = fb.clockRemainingSec ?? fb.halfDurationSec ?? 1200;
      if (nowMs === null) return base;
      const elapsed = Math.max(
        0,
        Math.floor((nowMs - new Date(fb.clockStartedAt).getTime()) / 1000)
      );
      return Math.max(0, base - elapsed);
    }
    if (fb.clockStatus === "finished") return 0;
    return fb.clockRemainingSec ?? fb.halfDurationSec ?? 1200;
  }, [fb.clockRemainingSec, fb.clockStartedAt, fb.clockStatus, fb.halfDurationSec, nowMs]);

  const team1Color = TEAM_COLORS[match.team1Name] ?? "#0D7377";
  const team2Color = TEAM_COLORS[match.team2Name] ?? "#D97706";
  const embedUrl = toEmbedStreamUrl(match.streamUrl);

  const isLive =
    fb.matchState === "half1" ||
    fb.matchState === "halftime" ||
    fb.matchState === "half2" ||
    fb.matchState === "penalties" ||
    fb.matchState === "toss";
  const isCompleted = fb.matchState === "completed";

  const winnerName =
    fb.winner === "team1"
      ? match.team1Name
      : fb.winner === "team2"
        ? match.team2Name
        : fb.winner === "draw"
          ? "Draw"
          : null;

  const shareText = `⚽ ${match.team1Name} vs ${match.team2Name} (${match.division.toUpperCase()} Football Match ${match.matchNo}) — Score: ${fb.team1Score} - ${fb.team2Score}${
    fb.penaltiesActive ? ` (Penalties: ${fb.team1Penalties} - ${fb.team2Penalties})` : ""
  }. Watch live on SMJV Youth Festival 2026!`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleWhatsAppShare = () => {
    const url = `https://wa.me/?text=${encodeURIComponent(`${shareText} ${window.location.href}`)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const activePlayers: MatchPlayerEntry[] =
    activeTeamTab === "team1"
      ? fb.team1Playing.length > 0
        ? fb.team1Playing
        : fb.team1VerifiedPlayers
      : fb.team2Playing.length > 0
        ? fb.team2Playing
        : fb.team2VerifiedPlayers;

  const t1Kicks = fb.penaltyKicks.filter((k) => k.team === "team1");
  const t2Kicks = fb.penaltyKicks.filter((k) => k.team === "team2");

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
              onClick={handleCopyLink}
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
                  isLive ? "text-rose-500 animate-pulse" : "text-amber-400"
                }`}
              />
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-white">
                FOOTBALL · Match {match.matchNo} Live Stream
              </span>
            </div>
            <button
              type="button"
              onClick={fetchLatest}
              disabled={refreshing}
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
                title={`${match.team1Name} vs ${match.team2Name} Football Live`}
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
                {match.team1Name} vs {match.team2Name} (2 × 20 Min Halves · 5-Kick Penalties)
              </p>
            </div>
          )}
        </section>

        {/* 2. GOOGLE-STYLE FOOTBALL SCOREBOARD */}
        <section className="mb-5 overflow-hidden rounded-2xl border border-slate-800 bg-[#1f2124] p-5 text-white shadow-xl md:px-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs text-slate-400">
              SMJV Youth Festival · {match.division.toUpperCase()} FOOTBALL
            </span>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-sky-400/30 bg-sky-500/10 px-2.5 py-0.5 font-mono text-xs font-bold text-sky-300">
                <Timer className="h-3.5 w-3.5" />
                {fb.matchState === "halftime"
                  ? "HALF TIME"
                  : fb.matchState === "penalties"
                    ? "PENALTIES"
                    : `H${fb.currentHalf}: ${formatClock(remainingSec)}`}
              </span>
              <span
                className={`rounded-md border px-2.5 py-0.5 font-mono text-xs font-bold uppercase ${
                  isLive
                    ? "border-rose-500/50 bg-rose-500/15 text-rose-400 animate-pulse"
                    : isCompleted
                      ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-300"
                      : "border-amber-400/40 bg-amber-400/10 text-amber-300"
                }`}
              >
                {fb.matchState}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 items-center gap-3">
            <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-3">
              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/20 font-display text-sm font-bold text-white"
                style={{ backgroundColor: team1Color }}
              >
                {teamShortCode(match.team1Name)}
              </div>
              <div>
                <div className="text-2xl font-bold text-white md:text-3xl">
                  {fb.team1Score}
                </div>
                <div className="text-xs font-medium text-slate-300 md:text-sm">
                  {match.team1Name}
                </div>
                <div className="font-mono text-[10px] text-slate-400">
                  H1: {fb.team1Half1} · H2: {fb.team1Half2}
                </div>
              </div>
            </div>

            <div className="text-center font-mono text-xs uppercase tracking-widest text-slate-400">
              SCORE
              <div className="mt-0.5 text-[10px] text-slate-500">2 × 20 Min Halves</div>
              {fb.penaltiesActive && (
                <div className="mt-1 inline-block rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                  PEN {fb.team1Penalties} - {fb.team2Penalties}
                </div>
              )}
            </div>

            <div className="flex flex-col items-end gap-2 text-right sm:flex-row-reverse sm:items-center sm:gap-3">
              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/20 font-display text-sm font-bold text-white"
                style={{ backgroundColor: team2Color }}
              >
                {teamShortCode(match.team2Name)}
              </div>
              <div>
                <div className="text-2xl font-bold text-white md:text-3xl">
                  {fb.team2Score}
                </div>
                <div className="text-xs font-medium text-slate-300 md:text-sm">
                  {match.team2Name}
                </div>
                <div className="font-mono text-[10px] text-slate-400">
                  H1: {fb.team2Half1} · H2: {fb.team2Half2}
                </div>
              </div>
            </div>
          </div>

          {fb.tossWinner && (
            <p className="mt-4 border-t border-white/10 pt-3 text-center text-xs text-slate-300">
              Toss won by <strong className="text-amber-300">{fb.tossWinner}</strong>
              {fb.tossDecision ? ` (opted for ${fb.tossDecision === "kickoff" ? "Kick-Off" : "Side"})` : ""}
            </p>
          )}

          {winnerName && (
            <div className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-4 py-2.5 text-sm font-bold text-emerald-300">
              <Trophy className="h-4 w-4 text-amber-400" />
              {winnerName === "Draw"
                ? "Match Ended in a Draw"
                : `${winnerName} won${fb.penaltiesActive ? ` on Penalties (${fb.team1Penalties}-${fb.team2Penalties})` : ""}`}
            </div>
          )}

          {fb.summaryNote && (
            <p className="mt-2 text-center text-xs text-slate-300">{fb.summaryNote}</p>
          )}

          {fb.matchState === "completed" &&
            (fb.bestDefender || fb.bestGoalkeeper) && (
              <div className="mt-3 grid gap-2 border-t border-white/10 pt-3 sm:grid-cols-2">
                {fb.bestDefender && (
                  <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-center text-xs text-amber-200">
                    <span className="font-mono text-[10px] uppercase text-amber-400">
                      Best Defender
                    </span>
                    <div className="mt-0.5 font-bold text-white">{fb.bestDefender}</div>
                  </div>
                )}
                {fb.bestGoalkeeper && (
                  <div className="rounded-xl border border-sky-400/30 bg-sky-500/10 px-3 py-2 text-center text-xs text-sky-200">
                    <span className="font-mono text-[10px] uppercase text-sky-400">
                      Best Goalkeeper
                    </span>
                    <div className="mt-0.5 font-bold text-white">{fb.bestGoalkeeper}</div>
                  </div>
                )}
              </div>
            )}
        </section>

        {/* Penalty Shootout Breakdown */}
        {fb.penaltiesActive && (
          <section className="mb-5 rounded-2xl border border-white/80 bg-white/85 p-5 shadow-lg backdrop-blur-md">
            <h3 className="mb-3 font-display text-base uppercase tracking-wider text-fest-deep">
              Penalty Shootout (5 Kicks + Sudden Death)
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { label: match.team1Name, kicks: t1Kicks, score: fb.team1Penalties },
                { label: match.team2Name, kicks: t2Kicks, score: fb.team2Penalties },
              ].map((t) => (
                <div
                  key={t.label}
                  className="rounded-xl border border-fest-border bg-white p-3"
                >
                  <div className="mb-2 flex items-center justify-between text-xs font-bold text-fest-deep">
                    <span>{t.label}</span>
                    <span className="font-mono text-[var(--maroon)]">{t.score}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {t.kicks.length === 0 ? (
                      <span className="text-xs text-fest-label">No kicks taken yet</span>
                    ) : (
                      t.kicks.map((k) => (
                        <span
                          key={`${t.label}-${k.kickNo}`}
                          title={k.playerName || `Kick ${k.kickNo}`}
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-mono text-xs font-bold ${
                            k.result === "scored"
                              ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                              : "border border-rose-200 bg-rose-50 text-rose-800"
                          }`}
                        >
                          #{k.kickNo} {k.result === "scored" ? "⚽" : "✕"}
                          {k.playerName ? ` ${k.playerName.split(" ")[0]}` : ""}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Match Events Timeline */}
        <section className="mb-5 rounded-2xl border border-white/80 bg-white/85 p-5 shadow-lg backdrop-blur-md">
          <h3 className="mb-3 font-display text-base uppercase tracking-wider text-fest-deep">
            Match Events (Goals &amp; Cards)
          </h3>
          {fb.events.length === 0 ? (
            <p className="text-xs text-fest-label">No goals or cards recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {fb.events.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between rounded-xl border border-fest-border bg-white px-3.5 py-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[var(--maroon)]">
                      H{ev.half} · {ev.minute}&apos;
                    </span>
                    <span>
                      {ev.type === "goal"
                        ? "⚽ GOAL"
                        : ev.type === "yellow"
                          ? "🟨 YELLOW"
                          : ev.type === "red"
                            ? "🟥 RED"
                            : "🔄 SUB"}
                    </span>
                    <span className="font-semibold text-fest-deep">
                      {ev.type === "sub"
                        ? `${ev.playerName ?? "Sub"} (for ${ev.playerOutName ?? "Player"})`
                        : ev.playerName
                          ? ev.playerName
                          : "Team Event"}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] font-bold text-fest-label">
                    {ev.team === "team1" ? match.team1Name : match.team2Name}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Squad Line-up */}
        <section className="rounded-2xl border border-white/80 bg-white/85 p-5 shadow-lg backdrop-blur-md">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg uppercase tracking-wide text-fest-deep">
                Playing 8 &amp; Squad
              </h2>
              <p className="text-xs text-fest-label">
                8 playing + 5 substitutes per team
              </p>
            </div>
            <div className="inline-flex rounded-xl border border-fest-border bg-slate-100 p-1">
              {(["team1", "team2"] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => setActiveTeamTab(side)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                    activeTeamTab === side
                      ? "bg-[var(--maroon)] text-white shadow-xs"
                      : "text-fest-label hover:text-fest-deep"
                  }`}
                >
                  {side === "team1" ? match.team1Name : match.team2Name}
                </button>
              ))}
            </div>
          </div>

          {activePlayers.length === 0 ? (
            <p className="text-xs text-fest-label">
              Playing squad will appear once the scorer scans player passes.
            </p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {activePlayers.map((player, idx) => (
                <div
                  key={`${player.name}-${idx}`}
                  className="flex items-center gap-3 rounded-xl border border-fest-border bg-white p-3"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-fest-border bg-slate-100">
                    {player.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={player.photoUrl}
                        alt={player.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <User className="h-4 w-4 text-fest-label" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-fest-deep">
                      {player.name}
                    </p>
                    <p className="truncate text-[11px] text-fest-label">
                      {player.role}
                      {player.jerseyNumber ? ` · #${player.jerseyNumber}` : ""}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </NewUiShell>
  );
}
