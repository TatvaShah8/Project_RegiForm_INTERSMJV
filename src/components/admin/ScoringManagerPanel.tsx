"use client";

import * as React from "react";
import Link from "next/link";
import {
  Trophy,
  Save,
  ExternalLink,
  RefreshCw,
  Tv,
  Users,
  Plus,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  canAccessDivision,
  canAccessSport,
  type AdminAccessProfile,
  type DivisionScope,
} from "@/lib/admin-access";
import {
  buildMatchSlug,
  buildMatchUrl,
  parseVsTeams,
  type CricketMatchState,
  type MatchCenterRecord,
  type TeamInningsScore,
} from "@/lib/match-scoring";
import type { ScheduleDay } from "@/lib/schedule";

interface ScoringManagerPanelProps {
  getToken: () => Promise<string>;
  currentAccess: AdminAccessProfile;
}

interface MatchOption {
  matchSlug: string;
  matchNo: string;
  day: string;
  time: string;
  team1Name: string;
  team2Name: string;
  label: string;
}

const MATCH_STATES: { value: CricketMatchState; label: string }[] = [
  { value: "upcoming", label: "Upcoming" },
  { value: "toss", label: "Toss" },
  { value: "live", label: "LIVE" },
  { value: "innings_break", label: "Innings Break" },
  { value: "completed", label: "Completed" },
];

function incrementOvers(oversStr: string, addBalls = 1): string {
  const [wStr, bStr] = (oversStr || "0").split(".");
  let whole = Number.parseInt(wStr || "0", 10);
  let balls = Number.parseInt(bStr || "0", 10);
  if (!Number.isFinite(whole) || whole < 0) whole = 0;
  if (!Number.isFinite(balls) || balls < 0 || balls > 5) balls = 0;
  const totalBalls = whole * 6 + balls + addBalls;
  if (totalBalls <= 0) return "0";
  const nextWhole = Math.floor(totalBalls / 6);
  const nextBalls = totalBalls % 6;
  return nextBalls === 0 ? String(nextWhole) : `${nextWhole}.${nextBalls}`;
}

export function ScoringManagerPanel({
  getToken,
  currentAccess,
}: ScoringManagerPanelProps) {
  const { toast } = useToast();
  const initialDivision: DivisionScope = canAccessDivision(currentAccess, "boys")
    ? "boys"
    : "girls";

  const [division, setDivision] = React.useState<DivisionScope>(initialDivision);
  const [matchOptions, setMatchOptions] = React.useState<MatchOption[]>([]);
  const [selectedSlug, setSelectedSlug] = React.useState<string>("");
  const [match, setMatch] = React.useState<MatchCenterRecord | null>(null);
  const [loadingList, setLoadingList] = React.useState(true);
  const [loadingMatch, setLoadingMatch] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const canScoreCricket = canAccessSport(currentAccess, "CRICKET");

  // Load Cricket fixtures from live schedule
  React.useEffect(() => {
    let active = true;
    setLoadingList(true);
    fetch(`/api/schedule?division=${division}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        const days: ScheduleDay[] = data?.days ?? [];
        const options: MatchOption[] = [];
        for (const d of days) {
          for (const s of d.sports) {
            if (s.name.trim().toUpperCase() !== "CRICKET") continue;
            for (const m of s.matches) {
              for (const p of m.pairings) {
                const parsed = parseVsTeams(p.label);
                if (!parsed) continue;
                options.push({
                  matchSlug: buildMatchSlug(parsed.team1, parsed.team2, m.no),
                  matchNo: m.no,
                  day: d.day,
                  time: m.time,
                  team1Name: parsed.team1,
                  team2Name: parsed.team2,
                  label: `${d.day} · Match ${m.no} (${m.time}): ${parsed.team1} VS ${parsed.team2}`,
                });
              }
            }
          }
        }
        setMatchOptions(options);
        setSelectedSlug(options[0]?.matchSlug ?? "");
      })
      .catch(() => {
        if (active) setMatchOptions([]);
      })
      .finally(() => {
        if (active) setLoadingList(false);
      });
    return () => {
      active = false;
    };
  }, [division]);

  const loadMatchDetail = React.useCallback(
    async (slug: string, refreshRoster = false) => {
      if (!slug || !canScoreCricket) {
        setMatch(null);
        return;
      }
      setLoadingMatch(true);
      try {
        const token = await getToken();
        const res = await fetch(
          `/api/admin/scoring?division=${division}&sport=cricket&matchSlug=${encodeURIComponent(slug)}${refreshRoster ? "&refreshRoster=1" : ""}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store",
          }
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not load match");
        setMatch(data.match);
      } catch (err) {
        toast({
          title: "MATCH LOAD ERROR",
          description: err instanceof Error ? err.message : "Failed to load",
          variant: "destructive",
        });
      } finally {
        setLoadingMatch(false);
      }
    },
    [canScoreCricket, division, getToken, toast]
  );

  React.useEffect(() => {
    if (selectedSlug) {
      loadMatchDetail(selectedSlug);
    } else {
      setMatch(null);
    }
  }, [loadMatchDetail, selectedSlug]);

  const updateTeamScore = (
    teamKey: "team1" | "team2",
    patch: Partial<TeamInningsScore>
  ) => {
    setMatch((prev) =>
      prev
        ? {
            ...prev,
            cricket: {
              ...prev.cricket,
              [teamKey]: { ...prev.cricket[teamKey], ...patch },
            },
          }
        : prev
    );
  };

  const handleSave = async () => {
    if (!match) return;
    setSaving(true);
    try {
      const token = await getToken();
      const res = await fetch("/api/admin/scoring", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          division: match.division,
          sport: match.sport,
          matchSlug: match.matchSlug,
          venue: match.venue ?? "",
          streamUrl: match.streamUrl ?? "",
          cricket: match.cricket,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save score");
      setMatch(data.match);
      toast({
        title: "SCORE PUBLISHED LIVE",
        description: `${match.team1Name} vs ${match.team2Name} updated.`,
      });
    } catch (err) {
      toast({
        title: "SAVE FAILED",
        description: err instanceof Error ? err.message : "Could not save score",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  if (!canScoreCricket) {
    return (
      <div className="rounded-2xl border border-white/80 bg-white/85 p-8 text-center shadow-sm">
        <Trophy className="mx-auto h-10 w-10 text-fest-orange" />
        <h2 className="mt-3 font-display text-2xl uppercase text-fest-deep">
          Cricket Scoring Not In Your Scope
        </h2>
        <p className="mt-1 text-sm text-fest-label">
          Your current Scoring scope does not include Cricket. Ask a Super Admin to update your sport scope.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Match Selector Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/80 bg-white/85 p-4 shadow-sm backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-2">
          {(["boys", "girls"] as DivisionScope[])
            .filter((d) => canAccessDivision(currentAccess, d))
            .map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDivision(d)}
                className={`rounded-xl px-3.5 py-2 font-display text-xs uppercase tracking-wider transition ${
                  division === d
                    ? "bg-gradient-to-r from-fest-yellow to-fest-orange text-fest-ink shadow-sm"
                    : "border border-fest-border bg-white text-fest-label"
                }`}
              >
                {d} Cricket
              </button>
            ))}

          <select
            value={selectedSlug}
            onChange={(e) => setSelectedSlug(e.target.value)}
            disabled={loadingList || matchOptions.length === 0}
            className="min-w-[260px] max-w-full rounded-xl border border-fest-border bg-white px-3 py-2 text-xs font-semibold text-fest-deep outline-none focus:border-fest-orange"
          >
            {matchOptions.length === 0 ? (
              <option value="">No Cricket VS fixtures found</option>
            ) : (
              matchOptions.map((opt) => (
                <option key={opt.matchSlug} value={opt.matchSlug}>
                  {opt.label}
                </option>
              ))
            )}
          </select>
        </div>

        {match && (
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={buildMatchUrl(
                match.division,
                match.sport,
                match.team1Name,
                match.team2Name,
                match.matchNo
              )}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-xl border border-fest-border bg-white px-3 py-2 text-xs font-semibold text-fest-deep hover:bg-slate-50"
            >
              Open Match Page <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-fest-yellow to-fest-orange px-4 py-2 font-display text-sm uppercase tracking-wider text-fest-ink shadow-md shadow-fest-orange/20 hover:brightness-105 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? "Publishing..." : "Publish Live Score"}
            </button>
          </div>
        )}
      </div>

      {loadingMatch || !match ? (
        <div className="rounded-2xl border border-white/80 bg-white/85 py-14 text-center text-sm text-fest-label">
          {loadingMatch ? "Loading match center..." : "Select a Cricket match above to manage live scores."}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Stream & Status Card */}
          <div className="grid gap-4 rounded-2xl border border-white/80 bg-white/85 p-5 shadow-sm md:grid-cols-2">
            <div>
              <label className="mb-1 flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase text-fest-label">
                <Tv className="h-3.5 w-3.5 text-fest-orange" />
                Live Stream URL (YouTube Live / Embed)
              </label>
              <input
                type="url"
                value={match.streamUrl ?? ""}
                onChange={(e) =>
                  setMatch((prev) =>
                    prev ? { ...prev, streamUrl: e.target.value } : prev
                  )
                }
                placeholder="https://www.youtube.com/watch?v=... or /live/..."
                className="w-full rounded-xl border border-fest-border bg-white px-3.5 py-2 text-sm outline-none focus:border-fest-orange"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-mono text-[11px] font-bold uppercase text-fest-label">
                  Match Status
                </label>
                <select
                  value={match.cricket.matchState}
                  onChange={(e) =>
                    setMatch((prev) =>
                      prev
                        ? {
                            ...prev,
                            cricket: {
                              ...prev.cricket,
                              matchState: e.target.value as CricketMatchState,
                            },
                          }
                        : prev
                    )
                  }
                  className="w-full rounded-xl border border-fest-border bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-fest-orange"
                >
                  {MATCH_STATES.map((st) => (
                    <option key={st.value} value={st.value}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-mono text-[11px] font-bold uppercase text-fest-label">
                  Venue / Ground
                </label>
                <input
                  type="text"
                  value={match.venue ?? ""}
                  onChange={(e) =>
                    setMatch((prev) =>
                      prev ? { ...prev, venue: e.target.value } : prev
                    )
                  }
                  placeholder="Cricket Ground 1"
                  className="w-full rounded-xl border border-fest-border bg-white px-3 py-2 text-sm outline-none focus:border-fest-orange"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] font-bold uppercase text-fest-label">
                Toss Winner & Decision
              </label>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={match.cricket.tossWinner ?? ""}
                  onChange={(e) =>
                    setMatch((prev) =>
                      prev
                        ? {
                            ...prev,
                            cricket: {
                              ...prev.cricket,
                              tossWinner: e.target.value || undefined,
                            },
                          }
                        : prev
                    )
                  }
                  className="rounded-xl border border-fest-border bg-white px-3 py-2 text-sm outline-none focus:border-fest-orange"
                >
                  <option value="">No toss yet</option>
                  <option value={match.team1Name}>{match.team1Name}</option>
                  <option value={match.team2Name}>{match.team2Name}</option>
                </select>
                <select
                  value={match.cricket.tossDecision ?? "bat"}
                  onChange={(e) =>
                    setMatch((prev) =>
                      prev
                        ? {
                            ...prev,
                            cricket: {
                              ...prev.cricket,
                              tossDecision: e.target.value as "bat" | "bowl",
                            },
                          }
                        : prev
                    )
                  }
                  className="rounded-xl border border-fest-border bg-white px-3 py-2 text-sm outline-none focus:border-fest-orange"
                >
                  <option value="bat">Chose to Bat</option>
                  <option value="bowl">Chose to Bowl</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] font-bold uppercase text-fest-label">
                Result / Headline Note
              </label>
              <input
                type="text"
                value={match.cricket.summaryNote ?? ""}
                onChange={(e) =>
                  setMatch((prev) =>
                    prev
                      ? {
                          ...prev,
                          cricket: {
                            ...prev.cricket,
                            summaryNote: e.target.value,
                          },
                        }
                      : prev
                  )
                }
                placeholder="e.g. Bhavnagar Warriors need 24 runs in 18 balls"
                className="w-full rounded-xl border border-fest-border bg-white px-3.5 py-2 text-sm outline-none focus:border-fest-orange"
              />
            </div>
          </div>

          {/* Team 1 & Team 2 Live Score Controls */}
          <div className="grid gap-4 md:grid-cols-2">
            {(
              [
                { key: "team1", name: match.team1Name },
                { key: "team2", name: match.team2Name },
              ] as const
            ).map(({ key, name }) => {
              const score = match.cricket[key];
              return (
                <div
                  key={key}
                  className="rounded-2xl border border-white/80 bg-white/85 p-5 shadow-sm"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="font-display text-xl uppercase text-fest-deep">
                      {name}
                    </h3>
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-fest-label">
                      <input
                        type="checkbox"
                        checked={score.yetToBat}
                        onChange={(e) =>
                          updateTeamScore(key, { yetToBat: e.target.checked })
                        }
                        className="rounded border-slate-300"
                      />
                      Yet to bat
                    </label>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-fest-label">
                        Runs
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={score.runs}
                        onChange={(e) =>
                          updateTeamScore(key, {
                            runs: Math.max(0, Number(e.target.value) || 0),
                            yetToBat: false,
                          })
                        }
                        className="w-full rounded-xl border border-fest-border px-3 py-2 text-base font-bold outline-none focus:border-fest-orange"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-fest-label">
                        Wickets
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={10}
                        value={score.wickets}
                        onChange={(e) =>
                          updateTeamScore(key, {
                            wickets: Math.min(
                              10,
                              Math.max(0, Number(e.target.value) || 0)
                            ),
                            yetToBat: false,
                          })
                        }
                        className="w-full rounded-xl border border-fest-border px-3 py-2 text-base font-bold outline-none focus:border-fest-orange"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-fest-label">
                        Overs
                      </label>
                      <input
                        type="text"
                        value={score.overs}
                        onChange={(e) =>
                          updateTeamScore(key, {
                            overs: e.target.value,
                            yetToBat: false,
                          })
                        }
                        placeholder="0.0"
                        className="w-full rounded-xl border border-fest-border px-3 py-2 text-base font-bold outline-none focus:border-fest-orange"
                      />
                    </div>
                  </div>

                  {/* Quick Live Tap Buttons */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {[1, 2, 4, 6].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() =>
                          updateTeamScore(key, {
                            runs: score.runs + r,
                            overs: incrementOvers(score.overs, 1),
                            yetToBat: false,
                          })
                        }
                        className="inline-flex items-center gap-0.5 rounded-lg border border-fest-orange/30 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-fest-deep hover:bg-amber-100"
                      >
                        <Plus className="h-3 w-3" />
                        {r}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        updateTeamScore(key, {
                          overs: incrementOvers(score.overs, 1),
                          yetToBat: false,
                        })
                      }
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                    >
                      Dot Ball
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateTeamScore(key, {
                          wickets: Math.min(10, score.wickets + 1),
                          overs: incrementOvers(score.overs, 1),
                          yetToBat: false,
                        })
                      }
                      className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                    >
                      +Wicket
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Player of the Match (shown on public page when status is Completed) */}
          <div className="rounded-2xl border border-white/80 bg-white/85 p-5 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-fest-orange" />
                <h3 className="font-display text-lg uppercase text-fest-deep">
                  Player of the Match (Shown when Completed)
                </h3>
              </div>
              {match.cricket.playerOfTheMatch?.name && (
                <button
                  type="button"
                  onClick={() =>
                    setMatch((prev) =>
                      prev
                        ? {
                            ...prev,
                            cricket: {
                              ...prev.cricket,
                              playerOfTheMatch: undefined,
                            },
                          }
                        : prev
                    )
                  }
                  className="text-xs font-semibold text-rose-600 hover:underline"
                >
                  Clear Award
                </button>
              )}
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              <div>
                <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-fest-label">
                  Pick from Squad (Optional)
                </label>
                <select
                  value=""
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!val) return;
                    const [teamSide, idxStr] = val.split(":");
                    const idx = Number(idxStr);
                    const list =
                      teamSide === "team1"
                        ? match.cricket.team1Players ?? []
                        : match.cricket.team2Players ?? [];
                    const picked = list[idx];
                    if (!picked) return;
                    const teamName =
                      teamSide === "team1" ? match.team1Name : match.team2Name;
                    setMatch((prev) =>
                      prev
                        ? {
                            ...prev,
                            cricket: {
                              ...prev.cricket,
                              playerOfTheMatch: {
                                name: picked.name,
                                team: teamName,
                                photoUrl: picked.photoUrl,
                                note: prev.cricket.playerOfTheMatch?.note ?? "",
                              },
                            },
                          }
                        : prev
                    );
                  }}
                  className="w-full rounded-xl border border-fest-border bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-fest-orange"
                >
                  <option value="">-- Select registered player --</option>
                  {(match.cricket.team1Players ?? []).map((p, idx) => (
                    <option key={`t1-${idx}`} value={`team1:${idx}`}>
                      {match.team1Name}: {p.name}
                    </option>
                  ))}
                  {(match.cricket.team2Players ?? []).map((p, idx) => (
                    <option key={`t2-${idx}`} value={`team2:${idx}`}>
                      {match.team2Name}: {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-fest-label">
                  Player Name
                </label>
                <input
                  type="text"
                  value={match.cricket.playerOfTheMatch?.name ?? ""}
                  onChange={(e) =>
                    setMatch((prev) =>
                      prev
                        ? {
                            ...prev,
                            cricket: {
                              ...prev.cricket,
                              playerOfTheMatch: {
                                name: e.target.value,
                                team:
                                  prev.cricket.playerOfTheMatch?.team ||
                                  match.team1Name,
                                note: prev.cricket.playerOfTheMatch?.note ?? "",
                                photoUrl:
                                  prev.cricket.playerOfTheMatch?.photoUrl,
                              },
                            },
                          }
                        : prev
                    )
                  }
                  placeholder="e.g. Aarav Shah"
                  className="w-full rounded-xl border border-fest-border bg-white px-3 py-2 text-sm outline-none focus:border-fest-orange"
                />
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-fest-label">
                  Performance Note
                </label>
                <input
                  type="text"
                  value={match.cricket.playerOfTheMatch?.note ?? ""}
                  onChange={(e) =>
                    setMatch((prev) =>
                      prev
                        ? {
                            ...prev,
                            cricket: {
                              ...prev.cricket,
                              playerOfTheMatch: {
                                name: prev.cricket.playerOfTheMatch?.name ?? "",
                                team:
                                  prev.cricket.playerOfTheMatch?.team ||
                                  match.team1Name,
                                note: e.target.value,
                                photoUrl:
                                  prev.cricket.playerOfTheMatch?.photoUrl,
                              },
                            },
                          }
                        : prev
                    )
                  }
                  placeholder="e.g. 52* (28) & 2/14"
                  className="w-full rounded-xl border border-fest-border bg-white px-3 py-2 text-sm outline-none focus:border-fest-orange"
                />
              </div>
            </div>
          </div>

          {/* Squad Line-up Tags & Roles Editor */}
          <div className="rounded-2xl border border-white/80 bg-white/85 p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Users className="h-5 w-5 text-fest-orange" />
                <div>
                  <h3 className="font-display text-lg uppercase text-fest-deep">
                    Squad Line-ups & Captain / Wicketkeeper Tags
                  </h3>
                  <p className="text-xs text-fest-label">
                    {match.team1Name} ({match.cricket.team1Players?.length ?? 0}) ·{" "}
                    {match.team2Name} ({match.cricket.team2Players?.length ?? 0})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => loadMatchDetail(match.matchSlug, true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-fest-border bg-white px-3 py-1.5 text-xs font-semibold text-fest-deep hover:bg-slate-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Sync Players from Registrations
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {(
                [
                  { key: "team1Players", title: match.team1Name },
                  { key: "team2Players", title: match.team2Name },
                ] as const
              ).map(({ key, title }) => {
                const list = match.cricket[key] ?? [];
                return (
                  <div key={key} className="rounded-xl border border-fest-border bg-white p-3.5">
                    <div className="mb-2.5 font-display text-sm uppercase text-fest-deep">
                      {title}
                    </div>
                    {list.length === 0 ? (
                      <p className="py-4 text-center text-xs text-fest-label">
                        No registered players found yet.
                      </p>
                    ) : (
                      <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                        {list.map((player, pIdx) => (
                          <div
                            key={`${player.name}-${pIdx}`}
                            className="grid grid-cols-[1fr_84px_118px] items-center gap-1.5 rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-1.5"
                          >
                            <span className="truncate text-xs font-semibold text-fest-deep">
                              {player.name}
                            </span>

                            <select
                              value={player.badge ?? ""}
                              onChange={(e) => {
                                const badge = e.target.value || undefined;
                                setMatch((prev) => {
                                  if (!prev) return prev;
                                  const nextList = [...(prev.cricket[key] ?? [])];
                                  nextList[pIdx] = { ...nextList[pIdx], badge };
                                  return {
                                    ...prev,
                                    cricket: { ...prev.cricket, [key]: nextList },
                                  };
                                });
                              }}
                              className="rounded-md border border-fest-border bg-white px-1.5 py-1 text-[11px] font-semibold"
                            >
                              <option value="">No Tag</option>
                              <option value="(C)">(C)</option>
                              <option value="(VC)">(VC)</option>
                              <option value="(Wk)">(Wk)</option>
                              <option value="(C & Wk)">(C &amp; Wk)</option>
                            </select>

                            <select
                              value={player.role || "Squad Player"}
                              onChange={(e) => {
                                const role = e.target.value;
                                setMatch((prev) => {
                                  if (!prev) return prev;
                                  const nextList = [...(prev.cricket[key] ?? [])];
                                  nextList[pIdx] = { ...nextList[pIdx], role };
                                  return {
                                    ...prev,
                                    cricket: { ...prev.cricket, [key]: nextList },
                                  };
                                });
                              }}
                              className="rounded-md border border-fest-border bg-white px-1.5 py-1 text-[11px]"
                            >
                              <option value="Squad Player">Squad Player</option>
                              <option value="Batsman">Batsman</option>
                              <option value="Bowler">Bowler</option>
                              <option value="All-Rounder">All-Rounder</option>
                              <option value="Wicketkeeper">Wicketkeeper</option>
                            </select>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
