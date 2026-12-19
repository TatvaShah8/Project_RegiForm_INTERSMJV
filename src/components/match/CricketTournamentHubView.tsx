"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Award, BarChart3, Calendar, Flame, Trophy } from "lucide-react";
import { TournamentNav } from "@/components/navigation/TournamentNav";
import { TEAM_COLORS } from "@/lib/schedule";
import { teamShortCode } from "@/lib/match-scoring";
import type { CricketTournamentHubData } from "@/lib/cricket-stats";

export function CricketTournamentHubView({
  data,
}: {
  data: CricketTournamentHubData;
}) {
  const [tab, setTab] = React.useState<"points" | "leaders" | "matches">("points");

  return (
    <div className="flex min-h-[100dvh] w-full flex-col">
      <TournamentNav
        activeNav="schedule"
        activeGender={data.division}
        showTabs={false}
      />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-16 pt-6 md:px-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <Link
            href={`/schedule/${data.division}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/75 px-3.5 py-1.5 font-mono text-xs font-bold text-fest-deep shadow-xs backdrop-blur-sm transition hover:bg-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to {data.division === "boys" ? "Boys" : "Girls"} Schedule
          </Link>

          <span className="rounded-full bg-fest-deep px-3 py-1 font-mono text-xs font-bold uppercase tracking-wider text-fest-yellow">
            🏏 {data.division} Cricket Hub · Points Table &amp; Stats
          </span>
        </div>

        {/* Sub-Navigation Tabs */}
        <div className="mb-5 inline-flex flex-wrap gap-1.5 rounded-2xl border border-white/80 bg-white/80 p-1.5 shadow-sm backdrop-blur-md">
          {(
            [
              { id: "points" as const, label: "Points Table (NRR)", icon: BarChart3 },
              { id: "leaders" as const, label: "Leaderboards", icon: Award },
              { id: "matches" as const, label: "Matches", icon: Calendar },
            ]
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-display text-xs uppercase tracking-wider transition ${
                tab === id
                  ? "bg-fest-deep text-fest-yellow shadow-xs"
                  : "text-fest-label hover:text-fest-deep"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* 1. POINTS TABLE (GROUP A & GROUP B) */}
        {tab === "points" && (
          <div className="space-y-5">
            {data.groups.map((group) => (
              <section
                key={group.id}
                className="overflow-hidden rounded-2xl border border-slate-800 bg-[#1f2124] text-white shadow-xl"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#17191c] px-5 py-3.5">
                  <div className="flex items-center gap-2">
                    <Trophy className="h-4 w-4 text-amber-400" />
                    <h2 className="font-display text-base uppercase tracking-wider text-white">
                      {data.division.toUpperCase()} CRICKET · {group.name}
                    </h2>
                  </div>
                  <span className="font-mono text-[10px] uppercase text-slate-400">
                    Win = 2 pts · Tie/NR = 1 pt · ICC/CricHeroes NRR
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/10 font-mono text-[10px] uppercase text-slate-400">
                        <th className="px-4 py-3">#</th>
                        <th className="px-3 py-3">Team</th>
                        <th className="px-2 py-3 text-right">M</th>
                        <th className="px-2 py-3 text-right">W</th>
                        <th className="px-2 py-3 text-right">L</th>
                        <th className="px-2 py-3 text-right">T/NR</th>
                        <th className="px-2 py-3 text-right">Pts</th>
                        <th className="px-3 py-3 text-right">NRR</th>
                        <th className="px-4 py-3 text-right">Form</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {group.rows.map((row, idx) => {
                        const color = TEAM_COLORS[row.team] ?? "#0D7377";
                        const nrrStr =
                          row.nrr > 0
                            ? `+${row.nrr.toFixed(3)}`
                            : row.nrr.toFixed(3);
                        return (
                          <tr key={row.team} className="hover:bg-white/[0.03]">
                            <td className="px-4 py-3 font-mono font-bold text-slate-400">
                              {idx + 1}
                            </td>
                            <td className="px-3 py-3">
                              <div className="flex items-center gap-2.5">
                                <span
                                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md font-mono text-[10px] font-extrabold text-white"
                                  style={{ backgroundColor: color }}
                                >
                                  {teamShortCode(row.team)}
                                </span>
                                <span className="font-semibold text-white">
                                  {row.team}
                                </span>
                              </div>
                            </td>
                            <td className="px-2 py-3 text-right font-mono text-slate-300">
                              {row.played}
                            </td>
                            <td className="px-2 py-3 text-right font-mono text-emerald-400 font-bold">
                              {row.won}
                            </td>
                            <td className="px-2 py-3 text-right font-mono text-rose-400">
                              {row.lost}
                            </td>
                            <td className="px-2 py-3 text-right font-mono text-slate-400">
                              {row.tied + row.noResult}
                            </td>
                            <td className="px-2 py-3 text-right font-mono text-sm font-black text-amber-300">
                              {row.points}
                            </td>
                            <td
                              className={`px-3 py-3 text-right font-mono font-bold ${
                                row.nrr > 0
                                  ? "text-emerald-400"
                                  : row.nrr < 0
                                    ? "text-rose-400"
                                    : "text-slate-400"
                              }`}
                            >
                              {nrrStr}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1">
                                {row.form.length === 0 ? (
                                  <span className="text-slate-500">—</span>
                                ) : (
                                  row.form.map((f, fi) => (
                                    <span
                                      key={fi}
                                      className={`inline-flex h-5 w-5 items-center justify-center rounded font-mono text-[10px] font-bold ${
                                        f === "W"
                                          ? "bg-emerald-500/20 text-emerald-300"
                                          : f === "L"
                                            ? "bg-rose-500/20 text-rose-300"
                                            : "bg-slate-600/40 text-slate-300"
                                      }`}
                                    >
                                      {f}
                                    </span>
                                  ))
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            ))}
          </div>
        )}

        {/* 2. LEADERBOARDS */}
        {tab === "leaders" && (
          <div className="grid gap-5 md:grid-cols-2">
            {/* Orange Cap */}
            <section className="overflow-hidden rounded-2xl border border-slate-800 bg-[#1f2124] text-white shadow-xl">
              <div className="flex items-center gap-2 border-b border-white/10 bg-[#17191c] px-5 py-3.5">
                <Flame className="h-4 w-4 text-orange-400" />
                <h2 className="font-display text-base uppercase tracking-wider text-orange-300">
                  Orange Cap · Top Run Scorers
                </h2>
              </div>
              <div className="divide-y divide-white/5 p-3">
                {data.orangeCap.length === 0 ? (
                  <p className="p-4 text-center text-xs text-slate-400">
                    No batting stats recorded yet.
                  </p>
                ) : (
                  data.orangeCap.map((b, i) => (
                    <div
                      key={`${b.team}-${b.name}`}
                      className="flex items-center justify-between gap-2 px-2 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-5 font-mono font-bold text-slate-400">
                          {i + 1}.
                        </span>
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-white">
                            {b.name}
                          </div>
                          <div className="truncate text-[10px] text-slate-400">
                            {b.team} · {b.matches} inn · SR {b.strikeRate} · 4s: {b.fours} · 6s: {b.sixes}
                          </div>
                        </div>
                      </div>
                      <div className="shrink-0 text-right font-mono">
                        <span className="text-base font-black text-orange-300">
                          {b.runs}
                        </span>
                        <span className="ml-1 text-[10px] text-slate-400">
                          ({b.balls})
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Purple Cap */}
            <section className="overflow-hidden rounded-2xl border border-slate-800 bg-[#1f2124] text-white shadow-xl">
              <div className="flex items-center gap-2 border-b border-white/10 bg-[#17191c] px-5 py-3.5">
                <Award className="h-4 w-4 text-purple-400" />
                <h2 className="font-display text-base uppercase tracking-wider text-purple-300">
                  Purple Cap · Top Wicket Takers
                </h2>
              </div>
              <div className="divide-y divide-white/5 p-3">
                {data.purpleCap.length === 0 ? (
                  <p className="p-4 text-center text-xs text-slate-400">
                    No bowling stats recorded yet.
                  </p>
                ) : (
                  data.purpleCap.map((bw, i) => (
                    <div
                      key={`${bw.team}-${bw.name}`}
                      className="flex items-center justify-between gap-2 px-2 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-5 font-mono font-bold text-slate-400">
                          {i + 1}.
                        </span>
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-white">
                            {bw.name}
                          </div>
                          <div className="truncate text-[10px] text-slate-400">
                            {bw.team} · {bw.overs} ov · {bw.runsConceded} R · Econ {bw.economy}
                          </div>
                        </div>
                      </div>
                      <div className="shrink-0 text-right font-mono">
                        <span className="text-base font-black text-purple-300">
                          {bw.wickets}
                        </span>
                        <span className="ml-1 text-[10px] text-slate-400">W</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Most Sixes & Most Fours */}
            <section className="overflow-hidden rounded-2xl border border-slate-800 bg-[#1f2124] text-white shadow-xl">
              <div className="border-b border-white/10 bg-[#17191c] px-5 py-3">
                <h3 className="font-display text-sm uppercase tracking-wider text-emerald-300">
                  Most Sixes
                </h3>
              </div>
              <div className="divide-y divide-white/5 p-3">
                {data.mostSixes.length === 0 ? (
                  <p className="p-3 text-center text-xs text-slate-400">No sixes yet.</p>
                ) : (
                  data.mostSixes.map((b, i) => (
                    <div
                      key={`6s-${b.team}-${b.name}`}
                      className="flex items-center justify-between px-2 py-2 text-xs"
                    >
                      <span className="truncate text-white">
                        {i + 1}. {b.name}{" "}
                        <span className="text-[10px] text-slate-400">({b.team})</span>
                      </span>
                      <span className="font-mono font-bold text-emerald-300">
                        {b.sixes} × 6
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className="overflow-hidden rounded-2xl border border-slate-800 bg-[#1f2124] text-white shadow-xl">
              <div className="border-b border-white/10 bg-[#17191c] px-5 py-3">
                <h3 className="font-display text-sm uppercase tracking-wider text-sky-300">
                  Most Fours
                </h3>
              </div>
              <div className="divide-y divide-white/5 p-3">
                {data.mostFours.length === 0 ? (
                  <p className="p-3 text-center text-xs text-slate-400">No fours yet.</p>
                ) : (
                  data.mostFours.map((b, i) => (
                    <div
                      key={`4s-${b.team}-${b.name}`}
                      className="flex items-center justify-between px-2 py-2 text-xs"
                    >
                      <span className="truncate text-white">
                        {i + 1}. {b.name}{" "}
                        <span className="text-[10px] text-slate-400">({b.team})</span>
                      </span>
                      <span className="font-mono font-bold text-sky-300">
                        {b.fours} × 4
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        )}

        {/* 3. MATCHES LIST */}
        {tab === "matches" && (
          <div className="space-y-3">
            {data.fixtures.map((f, idx) => {
              const card = (
                <div className="rounded-2xl border border-slate-800 bg-[#1f2124] p-4 text-white shadow-md transition hover:border-amber-400/50">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                    <span>
                      {f.day} · Match {f.matchNo} · {f.time}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                        f.matchState === "live"
                          ? "bg-rose-600 text-white"
                          : f.matchState === "completed"
                            ? "bg-emerald-600/20 text-emerald-300"
                            : "bg-white/10 text-slate-300"
                      }`}
                    >
                      {f.matchState}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-display text-sm uppercase text-white">
                      {f.label}
                    </div>
                    {f.team1ScoreText && f.team2ScoreText && (
                      <div className="font-mono text-xs text-amber-300">
                        {f.team1ScoreText} · {f.team2ScoreText}
                      </div>
                    )}
                  </div>
                  {f.summaryNote && (
                    <p className="mt-1.5 text-xs text-emerald-300">{f.summaryNote}</p>
                  )}
                </div>
              );
              return f.matchSlug ? (
                <Link
                  key={`${f.matchSlug}-${idx}`}
                  href={`/${data.division}/cricket/${f.matchSlug}`}
                  className="block"
                >
                  {card}
                </Link>
              ) : (
                <div key={`${f.label}-${idx}`}>{card}</div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
