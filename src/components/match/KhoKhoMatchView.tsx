"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  Check,
  Clock,
  MapPin,
  Radio,
  RefreshCw,
  Share2,
  Timer,
  Tv,
  User,
} from "lucide-react";
import { TournamentNav } from "@/components/navigation/TournamentNav";
import { useLiveMatchSync } from "@/hooks/use-live-match-sync";
import { TEAM_COLORS } from "@/lib/schedule";
import {
  computeKhoKhoTotals,
  teamShortCode,
  toEmbedStreamUrl,
  type KhoKhoTurnEntry,
  type MatchCenterRecord,
  type MatchPlayerEntry,
} from "@/lib/match-scoring";

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function KhoKhoMatchView({
  initialMatch,
}: {
  initialMatch: MatchCenterRecord;
}) {
  const { match, refreshing, fetchLatest } = useLiveMatchSync(
    initialMatch,
    initialMatch.khoKho?.matchState
  );
  const [activeTeamTab, setActiveTeamTab] = React.useState<"team1" | "team2">("team1");
  const [copied, setCopied] = React.useState(false);
  const [nowMs, setNowMs] = React.useState<number | null>(null);

  const kk = match.khoKho ?? {
    matchState: "upcoming" as const,
    team1VerifiedPlayers: [],
    team2VerifiedPlayers: [],
    team1Playing: [],
    team2Playing: [],
    turns: [],
    summaryNote: "",
  };

  const anyRunning = kk.turns.some((t) => t.clockStatus === "running");
  React.useEffect(() => {
    setNowMs(Date.now());
    if (!anyRunning) return;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [anyRunning]);

  const getTurnRemaining = (t: KhoKhoTurnEntry) => {
    if (t.clockStatus === "running" && t.clockStartedAt) {
      const base = t.clockRemainingSec ?? t.clockDurationSec ?? 540;
      if (nowMs === null) return base;
      const elapsed = Math.max(0, Math.floor((nowMs - new Date(t.clockStartedAt).getTime()) / 1000));
      return Math.max(0, base - elapsed);
    }
    if (t.clockStatus === "finished") return 0;
    return t.clockRemainingSec ?? t.clockDurationSec ?? 540;
  };

  const totals = computeKhoKhoTotals(kk.turns);
  const t1Color = TEAM_COLORS[match.team1Name] || "#D97706";
  const t2Color = TEAM_COLORS[match.team2Name] || "#0D7377";
  const isLive = kk.matchState === "live" || kk.matchState === "toss";
  const isCompleted = kk.matchState === "completed";
  const embedStream = match.streamUrl ? toEmbedStreamUrl(match.streamUrl) : null;

  const squadList: MatchPlayerEntry[] =
    activeTeamTab === "team1"
      ? kk.team1Playing.length > 0
        ? kk.team1Playing
        : kk.team1VerifiedPlayers
      : kk.team2Playing.length > 0
      ? kk.team2Playing
      : kk.team2VerifiedPlayers;

  const handleCopyShare = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (navigator.clipboard && url) {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }
    } catch {
      // ignore
    }
  };

  const handleWhatsAppShare = () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    const text = `🏃‍♀️ ${match.team1Name} vs ${match.team2Name} — Kho-Kho (${totals.team1Points}-${totals.team2Points}) Live Score: ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="flex min-h-[100dvh] w-full flex-col">
      <TournamentNav activeNav="schedule" activeGender={match.division} showTabs={false} />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pb-16 pt-6 md:px-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <Link
            href={`/schedule/${match.division}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/70 px-3.5 py-1.5 font-mono text-xs font-bold text-fest-deep shadow-xs backdrop-blur-sm transition hover:bg-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to {match.division} schedule
          </Link>
          <Link
            href={`/${match.division}/kho-kho`}
            className="inline-flex items-center gap-1.5 rounded-full bg-fest-deep px-3.5 py-1.5 font-mono text-xs font-bold text-fest-yellow shadow-xs transition hover:opacity-90"
          >
            Points Table →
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
              className="inline-flex items-center gap-1 rounded-full border border-white/80 bg-white/85 px-2.5 py-1 font-mono font-bold text-fest-deep shadow-2xs transition hover:bg-white"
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

        {/* Live Stream */}
        <section className="mb-5 overflow-hidden rounded-2xl border border-slate-800 bg-[#111317] shadow-xl">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Radio
                className={`h-4 w-4 ${
                  isLive ? "text-rose-500 animate-pulse" : "text-amber-400"
                }`}
              />
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-white">
                {match.sport} · Match {match.matchNo} Live Stream
              </span>
            </div>
            <button
              type="button"
              onClick={fetchLatest}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[11px] text-slate-300 hover:bg-white/10"
            >
              <RefreshCw className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>

          {embedStream ? (
            <div className="relative aspect-video w-full bg-black">
              <iframe
                src={embedStream}
                title={`${match.team1Name} vs ${match.team2Name} Live Stream`}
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
                The broadcast for {match.team1Name} vs {match.team2Name} (Match{" "}
                {match.matchNo}) will appear here as soon as the stream goes live.
              </p>
            </div>
          )}
        </section>

        {/* Stadium Hero Scoreboard */}
        <section className="mb-5 overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-6 text-white shadow-xl">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono font-bold uppercase text-amber-300">
              KHO-KHO · 2 TURNS × 9:00
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 font-mono text-[11px] font-bold uppercase ${
                isLive
                  ? "bg-rose-500/20 text-rose-300"
                  : isCompleted
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "bg-white/10 text-slate-300"
              }`}
            >
              {isLive && <Radio className="h-3 w-3 animate-pulse" />}
              {kk.matchState}
            </span>
          </div>

          <div className="grid grid-cols-3 items-center gap-4 py-2">
            <div className="text-left">
              <span
                className="inline-block rounded-lg px-2.5 py-1 font-mono text-xs font-bold text-white"
                style={{ backgroundColor: t1Color }}
              >
                {teamShortCode(match.team1Name)}
              </span>
              <h2 className="mt-2 font-display text-lg uppercase tracking-wide md:text-2xl">
                {match.team1Name}
              </h2>
            </div>

            <div className="text-center">
              <div className="font-display text-4xl font-bold tracking-tight md:text-5xl">
                {totals.team1Points} <span className="text-slate-500">-</span> {totals.team2Points}
              </div>
              <p className="mt-1 font-mono text-[11px] uppercase tracking-widest text-slate-400">
                Total Chasing Points
              </p>
            </div>

            <div className="text-right">
              <span
                className="inline-block rounded-lg px-2.5 py-1 font-mono text-xs font-bold text-white"
                style={{ backgroundColor: t2Color }}
              >
                {teamShortCode(match.team2Name)}
              </span>
              <h2 className="mt-2 font-display text-lg uppercase tracking-wide md:text-2xl">
                {match.team2Name}
              </h2>
            </div>
          </div>

          {kk.tossWinner && (
            <p className="mt-3 border-t border-white/10 pt-3 text-center font-mono text-xs text-amber-300">
              Toss: {kk.tossWinner} won &amp; chose to {kk.tossDecision || "chase"} first
            </p>
          )}
        </section>

        {/* Turn 1 & Turn 2 Cards */}
        <section className="mb-5 grid gap-3 md:grid-cols-2">
          {kk.turns.map((t) => {
            const chaser = t.chasingTeam === "team1" ? match.team1Name : match.team2Name;
            const defender = t.chasingTeam === "team1" ? match.team2Name : match.team1Name;
            return (
              <div
                key={t.turnNo}
                className="rounded-2xl border border-fest-border bg-white p-4 shadow-sm"
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-display text-sm uppercase tracking-wide text-fest-deep">
                    Turn {t.turnNo} · {chaser} Chasing
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-bold text-fest-deep">
                    <Timer className="h-3 w-3 text-fest-orange" />
                    {formatClock(getTurnRemaining(t))}
                  </span>
                </div>
                <p className="text-xs text-fest-label">Defending: {defender}</p>
                <div className="mt-2 font-display text-3xl font-bold text-fest-deep">
                  {t.points} <span className="text-sm font-normal text-fest-label">Pts</span>
                </div>
              </div>
            );
          })}
        </section>

        {/* Playing 9 / Verified Squads */}
        <section className="rounded-2xl border border-fest-border bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-sm uppercase tracking-wide text-fest-deep">
              Playing 9 &amp; Squad
            </h3>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTeamTab("team1")}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                  activeTeamTab === "team1"
                    ? "bg-fest-orange text-white"
                    : "border border-fest-border text-fest-deep"
                }`}
              >
                {match.team1Name}
              </button>
              <button
                type="button"
                onClick={() => setActiveTeamTab("team2")}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                  activeTeamTab === "team2"
                    ? "bg-fest-orange text-white"
                    : "border border-fest-border text-fest-deep"
                }`}
              >
                {match.team2Name}
              </button>
            </div>
          </div>
          {squadList.length === 0 ? (
            <p className="text-xs text-fest-label">No players scanned yet.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {squadList.map((p) => (
                <div
                  key={p.name}
                  className="flex items-center gap-2.5 rounded-xl border border-fest-border bg-fest-cream/20 px-3 py-2"
                >
                  <User className="h-4 w-4 text-fest-orange" />
                  <span className="text-xs font-semibold text-fest-deep">{p.name}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
