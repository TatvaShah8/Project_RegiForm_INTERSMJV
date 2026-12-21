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
import { NewUiShell } from "@/components/new-ui/NewUiShell";
import { TeamLogoBadge } from "@/components/match/TeamLogoBadge";
import { useLiveMatchSync } from "@/hooks/use-live-match-sync";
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
  return <TeamLogoBadge teamName={teamName} color={color} size="lg" />;
}

export function CricketMatchView({
  initialMatch,
}: {
  initialMatch: MatchCenterRecord;
}) {
  const { match, setMatch, refreshing, fetchLatest } = useLiveMatchSync(
    initialMatch,
    initialMatch.cricket.matchState
  );
  const [activeTeamTab, setActiveTeamTab] = React.useState<"team1" | "team2">(
    "team1"
  );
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
    <NewUiShell initialCategory={match.division === "girls" ? "girls" : "boys"} hideFooter>
      <div className="mx-auto w-full max-w-4xl flex-1 px-4 pb-16 pt-6 md:px-6">
        {/* Back & Match Meta */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <Link
            href={`/schedule/${match.division}`}
            className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold shadow-xs transition hover:opacity-80"
            style={{
              borderColor: "var(--line)",
              background: "var(--card)",
              color: "var(--ink)",
              textDecoration: "none",
            }}
          >
            <ArrowLeft className="h-3.5 w-3.5" style={{ color: "var(--maroon)" }} />
            Back to {match.division} schedule
          </Link>
          <Link
            href={`/${match.division}/cricket`}
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold shadow-xs transition hover:opacity-90"
            style={{
              background: "var(--maroon)",
              color: "#FAF5EB",
              textDecoration: "none",
            }}
          >
            Points Table &amp; Stats →
          </Link>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-semibold"
              style={{
                borderColor: "var(--line)",
                background: "var(--card)",
                color: "var(--ink)",
              }}
            >
              <Calendar className="h-3.5 w-3.5" style={{ color: "var(--maroon)" }} />
              {match.day} · {match.date}
            </span>
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-semibold tabular-nums"
              style={{
                borderColor: "var(--line)",
                background: "var(--card)",
                color: "var(--ink)",
              }}
            >
              <Clock className="h-3.5 w-3.5" style={{ color: "var(--maroon)" }} />
              {match.time}
            </span>
            {match.venue && (
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-semibold"
                style={{
                  borderColor: "var(--line)",
                  background: "var(--card)",
                  color: "var(--ink)",
                }}
              >
                <MapPin className="h-3.5 w-3.5" style={{ color: "var(--maroon)" }} />
                {match.venue}
              </span>
            )}
            <button
              type="button"
              onClick={handleCopyShare}
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-bold shadow-2xs transition hover:opacity-80"
              style={{
                borderColor: "var(--line)",
                background: "var(--card)",
                color: "var(--ink)",
              }}
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" style={{ color: "var(--success)" }} />
                  Copied
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" style={{ color: "var(--maroon)" }} />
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

        {/* 1. LIVE STREAM SECTION */}
        <section
          className="mb-5 overflow-hidden rounded-[18px] border shadow-[0_14px_34px_rgba(27,15,17,0.14)]"
          style={{
            borderColor: "rgba(246, 238, 221, 0.14)",
            background: "#1B0F11",
          }}
        >
          <div
            className="flex items-center justify-between border-b px-4 py-2.5"
            style={{ borderColor: "rgba(246, 238, 221, 0.12)" }}
          >
            <div className="flex items-center gap-2">
              <Radio
                className={`h-4 w-4 ${
                  cricket.matchState === "live" ? "animate-pulse" : ""
                }`}
                style={{ color: "#E2B33C" }}
              />
              <span className="text-xs font-bold uppercase tracking-wider text-[#F6EEDD]">
                {match.sport} · Match {match.matchNo} Live Stream
              </span>
            </div>
            <button
              type="button"
              onClick={fetchLatest}
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition hover:opacity-85"
              style={{
                borderColor: "rgba(246, 238, 221, 0.22)",
                background: "rgba(246, 238, 221, 0.1)",
                color: "#F6EEDD",
              }}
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
            <div
              className="flex aspect-[16/7] w-full flex-col items-center justify-center px-6 py-10 text-center"
              style={{
                background:
                  "radial-gradient(circle at 50% 35%, rgba(142, 31, 39, 0.28), rgba(27, 15, 17, 0.96) 72%)",
              }}
            >
              <Tv className="h-10 w-10" style={{ color: "#E2B33C" }} />
              <p className="mt-3 text-lg font-extrabold uppercase tracking-wide text-[#F6EEDD]">
                Live Stream Starting Soon
              </p>
              <p className="mt-1 max-w-md text-xs text-[#DED3C3]">
                The broadcast for {match.team1Name} vs {match.team2Name} (Match{" "}
                {match.matchNo}) will appear here as soon as the stream goes live.
              </p>
            </div>
          )}
        </section>

        {/* 2. MAROON CRICKET SCOREBOARD */}
        <section
          className="mb-5 overflow-hidden rounded-[18px] border text-[#FAF5EB] shadow-[0_14px_34px_rgba(27,15,17,0.14)]"
          style={{
            borderColor: "rgba(246, 238, 221, 0.18)",
            background: "#8E1F27",
          }}
        >
          <div className="px-5 pt-4 pb-5 md:px-7">
            {/* Top Status Row */}
            <div className="mb-4 flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#F7DC88]">
                SMJV Youth Festival · {match.division.toUpperCase()} {match.sport}
              </span>
              <span
                className="rounded-full px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider"
                style={{
                  background: "rgba(226, 179, 60, 0.22)",
                  color: "#F7DC88",
                  border: "1px solid rgba(226, 179, 60, 0.4)",
                }}
              >
                {badge.label}
              </span>
            </div>

            {/* Teams + Scores Row */}
            <div className="grid grid-cols-2 items-center gap-4">
              {/* Team 1 */}
              <div className="flex flex-col items-start gap-2.5 sm:flex-row sm:items-center sm:gap-4">
                <TeamCrest teamName={match.team1Name} color={color1} />
                <div>
                  {cricket.team1.yetToBat ? (
                    <div className="text-base font-bold text-[#F6EEDD]/85 md:text-lg">
                      Yet to bat
                    </div>
                  ) : (
                    <div className="flex items-baseline gap-1.5 tabular-nums">
                      <span className="text-2xl font-extrabold tracking-tight text-white md:text-3xl">
                        {cricket.team1.runs}/{cricket.team1.wickets}
                      </span>
                      <span className="text-xs font-semibold text-[#F6EEDD]/75 md:text-sm">
                        ({cricket.team1.overs})
                      </span>
                    </div>
                  )}
                  <div className="mt-0.5 text-sm font-bold text-[#FAF5EB] md:text-base">
                    {match.team1Name}
                  </div>
                </div>
              </div>

              {/* Team 2 */}
              <div className="flex flex-col items-end gap-2.5 text-right sm:flex-row-reverse sm:items-center sm:gap-4">
                <TeamCrest teamName={match.team2Name} color={color2} />
                <div>
                  {cricket.team2.yetToBat ? (
                    <div className="text-base font-bold text-[#F6EEDD]/85 md:text-lg">
                      Yet to bat
                    </div>
                  ) : (
                    <div className="flex items-baseline justify-end gap-1.5 tabular-nums">
                      <span className="text-2xl font-extrabold tracking-tight text-white md:text-3xl">
                        {cricket.team2.runs}/{cricket.team2.wickets}
                      </span>
                      <span className="text-xs font-semibold text-[#F6EEDD]/75 md:text-sm">
                        ({cricket.team2.overs})
                      </span>
                    </div>
                  )}
                  <div className="mt-0.5 text-sm font-bold text-[#FAF5EB] md:text-base">
                    {match.team2Name}
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Summary Lines */}
            <div
              className="mt-5 border-t pt-3.5 text-center"
              style={{ borderColor: "rgba(246, 238, 221, 0.2)" }}
            >
              <p className="text-sm font-bold text-[#FAF5EB]">{tossLine}</p>
              {cricket.summaryNote && (
                <p className="mt-1 text-xs font-bold text-[#F7DC88]">
                  {cricket.summaryNote}
                </p>
              )}
              {cricket.liveNote && (
                <p className="mt-1 text-xs text-[#F6EEDD]/80">
                  {cricket.liveNote}
                </p>
              )}
              {!cricket.summaryNote && (
                <p className="mt-1 text-xs text-[#F6EEDD]/75">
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
            <section
              className="mb-5 overflow-hidden rounded-[18px] border p-5 shadow-[0_14px_34px_rgba(27,15,17,0.09)] md:px-7"
              style={{
                borderColor: "var(--gold)",
                background: "var(--card)",
                color: "var(--ink)",
              }}
            >
              <div className="flex flex-wrap items-center gap-4">
                {cricket.playerOfTheMatch.photoUrl ? (
                  <img
                    src={cricket.playerOfTheMatch.photoUrl}
                    alt={cricket.playerOfTheMatch.name}
                    className="h-14 w-14 shrink-0 rounded-full border-2 object-cover"
                    style={{ borderColor: "var(--gold)" }}
                  />
                ) : (
                  <div
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2"
                    style={{
                      borderColor: "var(--gold)",
                      background: "rgba(226, 179, 60, 0.16)",
                      color: "var(--maroon)",
                    }}
                  >
                    <Award className="h-7 w-7" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div
                    className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest"
                    style={{ color: "var(--maroon)" }}
                  >
                    <Award className="h-3.5 w-3.5" />
                    Player of the Match
                  </div>
                  <div className="mt-0.5 text-lg font-extrabold" style={{ color: "var(--ink)" }}>
                    {cricket.playerOfTheMatch.name}
                  </div>
                  <div className="text-xs font-medium" style={{ color: "var(--muted)" }}>
                    {cricket.playerOfTheMatch.team}
                    {cricket.playerOfTheMatch.note
                      ? ` · ${cricket.playerOfTheMatch.note}`
                      : ""}
                  </div>
                </div>
              </div>
            </section>
          )}

        {/* 3. TEAM LINE-UPS / PLAYERS LIST */}
        <section
          className="overflow-hidden rounded-[18px] border shadow-[0_14px_34px_rgba(27,15,17,0.09)]"
          style={{
            borderColor: "var(--line)",
            background: "var(--card)",
            color: "var(--ink)",
          }}
        >
          {/* Team Tabs */}
          <div className="grid grid-cols-2 border-b" style={{ borderColor: "var(--line)" }}>
            <button
              type="button"
              onClick={() => setActiveTeamTab("team1")}
              className="border-b-2 px-4 py-3.5 text-center text-sm font-bold transition"
              style={
                activeTeamTab === "team1"
                  ? { borderColor: "var(--maroon)", color: "var(--maroon)", background: "var(--surface-warm)" }
                  : { borderColor: "transparent", color: "var(--muted)" }
              }
            >
              {match.team1Name}
            </button>
            <button
              type="button"
              onClick={() => setActiveTeamTab("team2")}
              className="border-b-2 px-4 py-3.5 text-center text-sm font-bold transition"
              style={
                activeTeamTab === "team2"
                  ? { borderColor: "var(--maroon)", color: "var(--maroon)", background: "var(--surface-warm)" }
                  : { borderColor: "transparent", color: "var(--muted)" }
              }
            >
              {match.team2Name}
            </button>
          </div>

          <div className="p-5 md:px-7">
            <div
              className="mb-4 flex items-center justify-between border-b pb-3"
              style={{ borderColor: "var(--line)" }}
            >
              <h2 className="text-sm font-extrabold md:text-base" style={{ color: "var(--ink)" }}>
                {activeTeamName} Line-up
              </h2>
              <span className="text-xs font-bold tabular-nums" style={{ color: "var(--muted)" }}>
                {players.length} Player{players.length === 1 ? "" : "s"}
              </span>
            </div>

            {players.length === 0 ? (
              <div className="py-10 text-center text-sm" style={{ color: "var(--muted)" }}>
                Squad line-up for {activeTeamName} will appear once players are
                confirmed.
              </div>
            ) : (
              <div>
                {players.map((player, idx) => (
                  <div
                    key={`${player.name}-${idx}`}
                    className="flex items-center gap-3.5 border-b py-3 last:border-b-0"
                    style={{ borderColor: "var(--line-soft)" }}
                  >
                    {player.photoUrl ? (
                      <img
                        src={player.photoUrl}
                        alt={player.name}
                        className="h-11 w-11 shrink-0 rounded-full border object-cover"
                        style={{
                          borderColor: "var(--line)",
                          background: "var(--surface-warm)",
                        }}
                      />
                    ) : (
                      <div
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border"
                        style={{
                          borderColor: "var(--line)",
                          background: "var(--surface-warm)",
                          color: "var(--muted)",
                        }}
                      >
                        <User className="h-5 w-5" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold md:text-base" style={{ color: "var(--ink)" }}>
                          {player.name}
                        </span>
                        {player.badge && (
                          <span
                            className="rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white"
                            style={{ background: "var(--maroon)" }}
                          >
                            {player.badge}
                          </span>
                        )}
                        {typeof player.jerseyNumber === "number" && (
                          <span
                            className="rounded-full border px-2 py-0.5 text-[10px] font-bold tabular-nums"
                            style={{
                              borderColor: "var(--line)",
                              background: "var(--surface-warm)",
                              color: "var(--maroon)",
                            }}
                          >
                            #{player.jerseyNumber}
                          </span>
                        )}
                      </div>
                      <p className="text-xs" style={{ color: "var(--muted)" }}>
                        {player.role || "Squad Player"}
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
