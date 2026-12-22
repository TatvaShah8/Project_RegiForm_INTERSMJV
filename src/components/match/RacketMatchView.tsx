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
  Tv,
  User,
} from "lucide-react";
import { NewUiShell } from "@/components/new-ui/NewUiShell";
import { TeamLogoBadge } from "@/components/match/TeamLogoBadge";
import { useLiveMatchSync } from "@/hooks/use-live-match-sync";
import { TEAM_COLORS } from "@/lib/schedule";
import {
  computeRacketTotals,
  computeTableTennisTotals,
  slugifyPart,
  teamShortCode,
  toEmbedStreamUrl,
  type MatchCenterRecord,
  type MatchPlayerEntry,
} from "@/lib/match-scoring";

export function RacketMatchView({
  sportKey,
  initialMatch,
}: {
  sportKey: "TABLE TENNIS" | "BADMINTON";
  initialMatch: MatchCenterRecord;
}) {
  const fieldName = sportKey === "TABLE TENNIS" ? "tableTennis" : "badminton";
  const sportLabel = sportKey === "TABLE TENNIS" ? "Table Tennis" : "Badminton";
  const sportEmoji = sportKey === "TABLE TENNIS" ? "🏓" : "🏸";
  const sportSlug = slugifyPart(sportKey);

  const { match, refreshing, fetchLatest } = useLiveMatchSync(
    initialMatch,
    initialMatch[fieldName]?.matchState
  );
  const [activeTeamTab, setActiveTeamTab] = React.useState<"team1" | "team2">("team1");
  const [copied, setCopied] = React.useState(false);

  const racket = match[fieldName] ?? {
    matchState: "upcoming" as const,
    team1VerifiedPlayers: [],
    team2VerifiedPlayers: [],
    sets: [],
    summaryNote: "",
  };

  const isTableTennis = sportKey === "TABLE TENNIS";
  const ttTotals =
    isTableTennis && racket.sets.length >= 9
      ? computeTableTennisTotals(racket.sets)
      : null;
  const totals = computeRacketTotals(racket.sets);
  const t1ScoreDisplay = ttTotals ? ttTotals.team1Games : totals.team1Sets;
  const t2ScoreDisplay = ttTotals ? ttTotals.team2Games : totals.team2Sets;
  const t1Color = TEAM_COLORS[match.team1Name] || "#D97706";
  const t2Color = TEAM_COLORS[match.team2Name] || "#0D7377";
  const isLive = racket.matchState === "live" || racket.matchState === "toss";
  const isCompleted = racket.matchState === "completed";
  const embedStream = match.streamUrl ? toEmbedStreamUrl(match.streamUrl) : null;

  const squadList: MatchPlayerEntry[] =
    activeTeamTab === "team1" ? racket.team1VerifiedPlayers : racket.team2VerifiedPlayers;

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
    const text = `${sportEmoji} ${match.team1Name} vs ${match.team2Name} — ${sportLabel} (${totals.team1Sets}-${totals.team2Sets}) Live Score: ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };

  return (
    <NewUiShell initialCategory={match.division === "girls" ? "girls" : "boys"} hideFooter>
      <div className="mx-auto w-full max-w-4xl flex-1 px-4 pb-16 pt-6 md:px-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <Link
            href={`/schedule/${match.division}`}
            className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold shadow-xs transition hover:opacity-80 no-underline" style={{ borderColor: "var(--line)", background: "var(--card)", color: "var(--ink)", textDecoration: "none" }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to {match.division} schedule
          </Link>
          <Link
            href={`/${match.division}/${sportSlug}`}
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold shadow-xs transition hover:opacity-90 no-underline" style={{ background: "var(--maroon)", color: "#FAF5EB", textDecoration: "none" }}
          >
            Points Table →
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
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--card)] px-3 py-1 font-bold text-[var(--ink)] shadow-2xs transition hover:opacity-80"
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

        {/* Live Stream */}
        <section className="mb-5 overflow-hidden rounded-[18px] border border-[rgba(246,238,221,0.14)] bg-[#1B0F11] shadow-[0_14px_34px_rgba(27,15,17,0.14)]">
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(246,238,221,0.22)] bg-[rgba(246,238,221,0.10)] px-2.5 py-1 text-[11px] font-bold text-[#F6EEDD] hover:bg-[rgba(246,238,221,0.18)]"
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
            <div className="flex aspect-[16/7] w-full flex-col items-center justify-center bg-[radial-gradient(circle_at_50%_35%,rgba(142,31,39,0.28),rgba(27,15,17,0.96)_72%)] px-6 py-10 text-center">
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
        <section className="mb-5 overflow-hidden rounded-[18px] border border-[rgba(246,238,221,0.18)] bg-[#8E1F27] p-6 text-[#FAF5EB] shadow-[0_14px_34px_rgba(27,15,17,0.14)]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono font-bold uppercase text-amber-300">
              {isTableTennis
                ? `${sportKey} · 3 GAMES (S–D–S) × BEST OF 3 SETS`
                : `${sportKey} · S–D–S (15 PTS · WIN BY 2)`}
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
              {racket.matchState}
            </span>
          </div>

          <div className="grid grid-cols-3 items-center gap-4 py-2">
            <div className="text-left">
              <TeamLogoBadge teamName={match.team1Name} color={t1Color} size="md" />
              <h2 className="mt-2 font-display text-lg uppercase tracking-wide md:text-2xl">
                {match.team1Name}
              </h2>
            </div>

            <div className="text-center">
              <div className="font-display text-4xl font-bold tracking-tight md:text-5xl">
                {t1ScoreDisplay} <span className="text-slate-500">-</span> {t2ScoreDisplay}
              </div>
              <p className="mt-1 font-mono text-[11px] uppercase tracking-widest text-slate-400">
                {ttTotals ? "Games Won (Best of 3)" : "Sets Won (Best of 3)"}
              </p>
            </div>

            <div className="text-right">
              <TeamLogoBadge teamName={match.team2Name} color={t2Color} size="md" />
              <h2 className="mt-2 font-display text-lg uppercase tracking-wide md:text-2xl">
                {match.team2Name}
              </h2>
            </div>
          </div>

          {racket.tossWinner && (
            <p className="mt-3 border-t border-white/10 pt-3 text-center font-mono text-xs text-amber-300">
              Toss: {racket.tossWinner} won &amp; chose to {racket.tossDecision || "serve"}
            </p>
          )}
        </section>

        {/* S-D-S Game / Set Breakdown */}
        <section className="mb-5 grid gap-3 md:grid-cols-3">
          {ttTotals
            ? ttTotals.games.map((g) => {
                const p1List = g.sets[0]?.team1Players ?? [];
                const p2List = g.sets[0]?.team2Players ?? [];
                return (
                  <div
                    key={g.gameNo}
                    className="rounded-2xl border border-fest-border bg-white p-4 shadow-sm"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-display text-sm uppercase tracking-wide text-fest-deep">
                        Game {g.gameNo} · {g.format}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-slate-700">
                        {g.team1SubSets} – {g.team2SubSets}
                      </span>
                    </div>
                    <div className="space-y-1.5 py-1">
                      {g.sets.map((s, subIdx) => (
                        <div
                          key={s.setNo}
                          className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1 font-mono text-xs font-bold text-fest-deep"
                        >
                          <span>Set {subIdx + 1}</span>
                          <span>
                            {s.team1Points} - {s.team2Points}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-2 space-y-1 text-[11px] text-fest-label">
                      <div>
                        <span className="font-bold text-fest-deep">{teamShortCode(match.team1Name)}: </span>
                        {p1List.length > 0 ? p1List.map((p) => p.name).join(" & ") : "Pending"}
                      </div>
                      <div>
                        <span className="font-bold text-fest-deep">{teamShortCode(match.team2Name)}: </span>
                        {p2List.length > 0 ? p2List.map((p) => p.name).join(" & ") : "Pending"}
                      </div>
                    </div>
                  </div>
                );
              })
            : racket.sets.map((s) => (
            <div
              key={s.setNo}
              className="rounded-2xl border border-fest-border bg-white p-4 shadow-sm"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="font-display text-sm uppercase tracking-wide text-fest-deep">
                  Set {s.setNo} · {s.format}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                    s.winner === "team1" || s.winner === "team2"
                      ? "bg-emerald-500/15 text-emerald-700"
                      : s.status === "live"
                      ? "bg-rose-500/15 text-rose-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {s.winner === "team1"
                    ? `${teamShortCode(match.team1Name)} Won`
                    : s.winner === "team2"
                    ? `${teamShortCode(match.team2Name)} Won`
                    : s.status}
                </span>
              </div>
              <div className="my-2 text-center font-display text-3xl font-bold text-fest-deep">
                {s.team1Points} <span className="text-slate-400">-</span> {s.team2Points}
              </div>
              <div className="mt-2 space-y-1 text-[11px] text-fest-label">
                <div>
                  <span className="font-bold text-fest-deep">{teamShortCode(match.team1Name)}: </span>
                  {s.team1Players.length > 0
                    ? s.team1Players.map((p) => p.name).join(" & ")
                    : "Pending"}
                </div>
                <div>
                  <span className="font-bold text-fest-deep">{teamShortCode(match.team2Name)}: </span>
                  {s.team2Players.length > 0
                    ? s.team2Players.map((p) => p.name).join(" & ")
                    : "Pending"}
                </div>
              </div>
            </div>
          ))}
        </section>

        {/* Verified Squads */}
        <section className="rounded-2xl border border-fest-border bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-sm uppercase tracking-wide text-fest-deep">
              Verified Squads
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
                  <User className="h-4 w-4 text-[var(--maroon)]" />
                  <span className="text-xs font-semibold text-fest-deep">{p.name}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </NewUiShell>
  );
}
