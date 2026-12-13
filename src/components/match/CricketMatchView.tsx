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
  Award,
  Flame,
} from "lucide-react";
import { TournamentNav } from "@/components/navigation/TournamentNav";
import { CricketScorecardSection } from "@/components/match/CricketScorecardSection";
import { TEAM_COLORS } from "@/lib/schedule";
import {
  calculateCrr,
  teamShortCode,
  toEmbedStreamUrl,
  type MatchCenterRecord,
  type MatchPlayerEntry,
} from "@/lib/match-scoring";

const STATE_BADGE: Record<
  MatchCenterRecord["cricket"]["matchState"],
  { label: string; className: string }
> = {
  upcoming: {
    label: "Upcoming",
    className: "text-amber-300 border-amber-400/40 bg-amber-400/10",
  },
  toss: {
    label: "Toss",
    className: "text-emerald-400 border-emerald-400/40 bg-emerald-400/10",
  },
  live: {
    label: "LIVE",
    className: "text-rose-400 border-rose-500/50 bg-rose-500/15 animate-pulse",
  },
  innings_break: {
    label: "Innings Break",
    className: "text-sky-300 border-sky-400/40 bg-sky-400/10",
  },
  completed: {
    label: "Completed",
    className: "text-emerald-300 border-emerald-400/40 bg-emerald-400/10",
  },
};

function TeamCrest({
  teamName,
  color,
}: {
  teamName: string;
  color: string;
}) {
  return (
    <div
      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/20 font-display text-sm font-bold tracking-wider text-white shadow-md md:h-14 md:w-14 md:text-base"
      style={{ backgroundColor: color }}
    >
      {teamShortCode(teamName)}
    </div>
  );
}

export function CricketMatchView({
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
  const [votedTeam, setVotedTeam] = React.useState<"team1" | "team2" | null>(
    null
  );
  const [voting, setVoting] = React.useState(false);

  const voteStorageKey = `smjv_poll_${match.matchKey}`;

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(voteStorageKey);
      if (saved === "team1" || saved === "team2") {
        setVotedTeam(saved);
      }
    } catch {}
  }, [voteStorageKey]);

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

  const handleVote = async (team: "team1" | "team2") => {
    if (votedTeam || voting) return;
    setVoting(true);
    try {
      const res = await fetch(
        `/api/matches/${match.division}/${encodeURIComponent(match.sport.toLowerCase())}/${encodeURIComponent(match.matchSlug)}/vote`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ team }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        setMatch((prev) => ({
          ...prev,
          cricket: { ...prev.cricket, poll: data.poll },
        }));
        setVotedTeam(team);
        try {
          window.localStorage.setItem(voteStorageKey, team);
        } catch {}
      }
    } catch {
      // ignore transient error
    } finally {
      setVoting(false);
    }
  };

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
      // ignore transient poll errors
    } finally {
      setRefreshing(false);
    }
  }, [match.division, match.matchSlug, match.sport]);

  React.useEffect(() => {
    const state = match.cricket.matchState;
    if (state !== "live" && state !== "toss" && state !== "innings_break") {
      return;
    }
    const timer = setInterval(fetchLatest, 8000);
    return () => clearInterval(timer);
  }, [fetchLatest, match.cricket.matchState]);

  const { cricket } = match;
  const embedUrl = toEmbedStreamUrl(match.streamUrl);
  const badge = STATE_BADGE[cricket.matchState] ?? STATE_BADGE.upcoming;
  const color1 = TEAM_COLORS[match.team1Name] ?? "#B91C1C";
  const color2 = TEAM_COLORS[match.team2Name] ?? "#1D4ED8";

  // Determine CRR to display (active batting team)
  const activeInnings = !cricket.team2.yetToBat
    ? cricket.team2
    : !cricket.team1.yetToBat
      ? cricket.team1
      : null;
  const crr = activeInnings
    ? calculateCrr(activeInnings.runs, activeInnings.overs)
    : "0.0";

  const tossLine =
    cricket.tossWinner && cricket.tossDecision
      ? `${teamShortCode(cricket.tossWinner)} chose to ${cricket.tossDecision} · CRR: ${crr}`
      : `CRR: ${crr}`;

  const players: MatchPlayerEntry[] =
    activeTeamTab === "team1"
      ? (cricket.team1Playing && cricket.team1Playing.length > 0
          ? cricket.team1Playing
          : cricket.team1Players ?? [])
      : (cricket.team2Playing && cricket.team2Playing.length > 0
          ? cricket.team2Playing
          : cricket.team2Players ?? []);
  const activeTeamName =
    activeTeamTab === "team1" ? match.team1Name : match.team2Name;

  return (
    <div className="flex min-h-[100dvh] w-full flex-col">
      <TournamentNav activeNav="schedule" activeGender={match.division} showTabs={false} />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pb-16 pt-6 md:px-6">
        {/* Back & Match Meta */}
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

        {/* 1. LIVE STREAM SECTION */}
        <section className="mb-5 overflow-hidden rounded-2xl border border-slate-800 bg-[#111317] shadow-xl">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Radio
                className={`h-4 w-4 ${
                  cricket.matchState === "live"
                    ? "text-rose-500 animate-pulse"
                    : "text-amber-400"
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

        {/* 2. GOOGLE-STYLE CRICKET SCOREBOARD */}
        <section className="mb-5 overflow-hidden rounded-2xl border border-slate-800 bg-[#1f2124] text-white shadow-xl">
          <div className="px-5 pt-4 pb-5 md:px-7">
            {/* Top Status Row */}
            <div className="mb-4 flex items-center justify-between">
              <span className="font-mono text-xs text-slate-400">
                SMJV Youth Festival · {match.division.toUpperCase()} {match.sport}
              </span>
              <span
                className={`rounded-md border px-2.5 py-0.5 font-mono text-xs font-bold ${badge.className}`}
              >
                {badge.label}
              </span>
            </div>

            {/* Teams + Scores Row (mirrors Google Cricket Card) */}
            <div className="grid grid-cols-2 items-center gap-4">
              {/* Team 1 */}
              <div className="flex flex-col items-start gap-2.5 sm:flex-row sm:items-center sm:gap-4">
                <TeamCrest teamName={match.team1Name} color={color1} />
                <div>
                  {cricket.team1.yetToBat ? (
                    <div className="text-base font-medium text-slate-300 md:text-lg">
                      Yet to bat
                    </div>
                  ) : (
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xl font-bold tracking-tight text-white md:text-2xl">
                        {cricket.team1.runs}/{cricket.team1.wickets}
                      </span>
                      <span className="text-xs text-slate-400 md:text-sm">
                        ({cricket.team1.overs})
                      </span>
                    </div>
                  )}
                  <div className="mt-0.5 text-sm font-medium text-slate-200 md:text-base">
                    {match.team1Name}
                  </div>
                </div>
              </div>

              {/* Team 2 */}
              <div className="flex flex-col items-end gap-2.5 text-right sm:flex-row-reverse sm:items-center sm:gap-4">
                <TeamCrest teamName={match.team2Name} color={color2} />
                <div>
                  {cricket.team2.yetToBat ? (
                    <div className="text-base font-medium text-slate-300 md:text-lg">
                      Yet to bat
                    </div>
                  ) : (
                    <div className="flex items-baseline justify-end gap-1.5">
                      <span className="text-xl font-bold tracking-tight text-white md:text-2xl">
                        {cricket.team2.runs}/{cricket.team2.wickets}
                      </span>
                      <span className="text-xs text-slate-400 md:text-sm">
                        ({cricket.team2.overs})
                      </span>
                    </div>
                  )}
                  <div className="mt-0.5 text-sm font-medium text-slate-200 md:text-base">
                    {match.team2Name}
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Summary Lines */}
            <div className="mt-5 border-t border-white/10 pt-3.5 text-center">
              <p className="text-sm font-medium text-slate-100">{tossLine}</p>
              {cricket.summaryNote && (
                <p className="mt-1 text-xs font-semibold text-amber-300">
                  {cricket.summaryNote}
                </p>
              )}
              {cricket.liveNote && (
                <p className="mt-1 text-xs text-slate-400">
                  {cricket.liveNote}
                </p>
              )}
              {!cricket.summaryNote && (
                <p className="mt-1 text-xs text-slate-400">
                  Match {match.matchNo} · {match.day} ({match.time})
                </p>
              )}
            </div>
          </div>
        </section>

        {/* 2A. FULL BATTING & BOWLING SCORECARD */}
        <CricketScorecardSection
          cricket={cricket}
          team1Name={match.team1Name}
          team2Name={match.team2Name}
        />

        {/* 2B. PLAYER OF THE MATCH SPOTLIGHT (Completed Matches) */}
        {cricket.matchState === "completed" &&
          cricket.playerOfTheMatch?.name && (
            <section className="mb-5 overflow-hidden rounded-2xl border border-amber-400/30 bg-gradient-to-r from-[#242018] via-[#1f2124] to-[#1f2124] p-5 text-white shadow-xl md:px-7">
              <div className="flex flex-wrap items-center gap-4">
                {cricket.playerOfTheMatch.photoUrl ? (
                  <img
                    src={cricket.playerOfTheMatch.photoUrl}
                    alt={cricket.playerOfTheMatch.name}
                    className="h-14 w-14 shrink-0 rounded-full border-2 border-amber-400 object-cover"
                  />
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-amber-400/60 bg-amber-400/15 text-amber-300">
                    <Award className="h-7 w-7" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-widest text-amber-400">
                    <Award className="h-3.5 w-3.5" />
                    Player of the Match
                  </div>
                  <div className="mt-0.5 text-lg font-bold text-white">
                    {cricket.playerOfTheMatch.name}
                  </div>
                  <div className="text-xs text-slate-300">
                    {cricket.playerOfTheMatch.team}
                    {cricket.playerOfTheMatch.note
                      ? ` · ${cricket.playerOfTheMatch.note}`
                      : ""}
                  </div>
                </div>
              </div>
            </section>
          )}

        {/* 2C. LIVE FAN POLL ("WHO WILL WIN?") */}
        {(() => {
          const t1Votes = cricket.poll?.team1Votes ?? 0;
          const t2Votes = cricket.poll?.team2Votes ?? 0;
          const totalVotes = t1Votes + t2Votes;
          const t1Pct =
            totalVotes > 0 ? Math.round((t1Votes / totalVotes) * 100) : 50;
          const t2Pct = totalVotes > 0 ? 100 - t1Pct : 50;

          return (
            <section className="mb-5 rounded-2xl border border-slate-800 bg-[#1f2124] p-5 text-white shadow-xl md:px-7">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Flame className="h-4 w-4 text-amber-400" />
                  <h2 className="text-sm font-semibold text-white">
                    Who will win?
                  </h2>
                </div>
                <span className="font-mono text-xs text-slate-400">
                  {totalVotes} vote{totalVotes === 1 ? "" : "s"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={Boolean(votedTeam) || voting}
                  onClick={() => handleVote("team1")}
                  className={`rounded-xl border px-3 py-2.5 text-left transition ${
                    votedTeam === "team1"
                      ? "border-amber-400 bg-amber-400/15 text-white"
                      : "border-white/10 bg-white/5 text-slate-200 hover:border-white/30 hover:bg-white/10 disabled:opacity-80"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold md:text-sm">
                    <span className="truncate">{match.team1Name}</span>
                    <span className="font-mono text-amber-300">{t1Pct}%</span>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={Boolean(votedTeam) || voting}
                  onClick={() => handleVote("team2")}
                  className={`rounded-xl border px-3 py-2.5 text-right transition ${
                    votedTeam === "team2"
                      ? "border-amber-400 bg-amber-400/15 text-white"
                      : "border-white/10 bg-white/5 text-slate-200 hover:border-white/30 hover:bg-white/10 disabled:opacity-80"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold md:text-sm">
                    <span className="font-mono text-sky-300">{t2Pct}%</span>
                    <span className="truncate">{match.team2Name}</span>
                  </div>
                </button>
              </div>

              <div className="mt-3 flex h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="transition-all duration-500"
                  style={{ width: `${t1Pct}%`, backgroundColor: color1 }}
                />
                <div
                  className="transition-all duration-500"
                  style={{ width: `${t2Pct}%`, backgroundColor: color2 }}
                />
              </div>

              {votedTeam && (
                <p className="mt-2 text-center font-mono text-[11px] text-emerald-400">
                  Vote recorded for{" "}
                  {votedTeam === "team1" ? match.team1Name : match.team2Name}
                </p>
              )}
            </section>
          );
        })()}

        {/* 3. TEAM LINE-UPS / PLAYERS LIST (mirrors Google Line-up Tabs) */}
        <section className="overflow-hidden rounded-2xl border border-slate-800 bg-[#1f2124] text-white shadow-xl">
          {/* Team Tabs */}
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
                {activeTeamName} Line-up
              </h2>
              <span className="font-mono text-xs text-slate-400">
                {players.length} Player{players.length === 1 ? "" : "s"}
              </span>
            </div>

            {players.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-400">
                Squad line-up for {activeTeamName} will appear once players are
                confirmed.
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {players.map((player, idx) => (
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
                        {player.badge && (
                          <span className="rounded bg-amber-400/15 px-1.5 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                            {player.badge}
                          </span>
                        )}
                        {typeof player.jerseyNumber === "number" && (
                          <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                            #{player.jerseyNumber}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400">
                        {player.role || "Squad Player"}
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
