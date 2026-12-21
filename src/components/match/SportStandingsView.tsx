"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Calendar, Clock, MapPin, Radio, Trophy } from "lucide-react";
import { NewUiShell } from "@/components/new-ui/NewUiShell";
import { TEAM_COLORS } from "@/lib/schedule";
import { teamShortCode } from "@/lib/match-scoring";
import { TeamLogoBadge } from "@/components/match/TeamLogoBadge";
import type { SportStandingsHubData } from "@/lib/sport-standings";

export function SportStandingsView({ data }: { data: SportStandingsHubData }) {
  const [tab, setTab] = React.useState<"points" | "matches">("points");

  return (
    <NewUiShell initialCategory={data.division === "girls" ? "girls" : "boys"}>
      <div className="mx-auto max-w-5xl px-4 pb-16 pt-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <Link
            href={`/schedule/${data.division}`}
            className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold shadow-xs transition hover:opacity-80"
            style={{
              borderColor: "var(--line)",
              background: "var(--card)",
              color: "var(--ink)",
            }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to {data.division === "boys" ? "Boys" : "Girls"} Schedule
          </Link>
        </div>

        {/* Sport Switcher Pills */}
        <div className="mb-5 flex flex-wrap gap-1.5">
          {data.allSports.map((sp) => {
            const active = sp.slug === data.sportSlug;
            return (
              <Link
                key={sp.slug}
                href={`/${data.division}/${sp.slug}`}
                className="rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wide transition"
                style={
                  active
                    ? { borderColor: "var(--maroon)", background: "var(--maroon)", color: "#ffffff" }
                    : { borderColor: "var(--line)", background: "var(--card)", color: "var(--ink)" }
                }
              >
                {sp.name}
              </Link>
            );
          })}
        </div>

        {/* Header */}
        <section
          className="mb-5 rounded-[18px] border p-6 text-white shadow-sm"
          style={{ borderColor: "var(--maroon)", background: "var(--maroon)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[11px] font-bold uppercase"
                style={{ background: "rgba(226, 179, 60, 0.2)", color: "#F7DC88" }}
              >
                <Trophy className="h-3 w-3" />
                {data.division === "boys" ? "Boys" : "Girls"} {data.sportName} · Groups A &amp; B
              </span>
              <h1 className="mt-2 text-2xl font-extrabold uppercase tracking-tight md:text-3xl">
                {data.sportName} Points Table &amp; Fixtures
              </h1>
              <p className="mt-1 text-xs text-white/80">
                Win = 2 pts · Draw = 1 pt · Loss = 0 pts · Sorted by Points, Diff &amp; Score
              </p>
            </div>
            <div className="flex gap-1.5 rounded-xl bg-white/10 p-1">
              <button
                type="button"
                onClick={() => setTab("points")}
                className={`rounded-lg px-3 py-1.5 font-mono text-xs font-bold uppercase ${
                  tab === "points" ? "bg-fest-orange text-white" : "text-slate-300"
                }`}
              >
                Points Table
              </button>
              <button
                type="button"
                onClick={() => setTab("matches")}
                className={`rounded-lg px-3 py-1.5 font-mono text-xs font-bold uppercase ${
                  tab === "matches" ? "bg-fest-orange text-white" : "text-slate-300"
                }`}
              >
                Matches ({data.fixtures.length})
              </button>
            </div>
          </div>
        </section>

        {tab === "points" ? (
          <div className="space-y-5">
            {data.groups.map((grp) => (
              <section
                key={grp.group}
                className="overflow-hidden rounded-2xl border border-fest-border bg-white shadow-sm"
              >
                <div className="flex items-center justify-between border-b border-fest-border bg-fest-cream/40 px-4 py-3">
                  <h2 className="font-display text-base uppercase tracking-wide text-fest-deep">
                    {grp.label}
                  </h2>
                  <span className="font-mono text-[11px] font-bold text-fest-label">
                    {grp.rows.length} TEAMS
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-fest-border bg-slate-50 font-mono text-[11px] uppercase text-fest-label">
                      <tr>
                        <th className="px-4 py-2.5">#</th>
                        <th className="px-4 py-2.5">Team</th>
                        <th className="px-2 py-2.5 text-center">M</th>
                        <th className="px-2 py-2.5 text-center">W</th>
                        <th className="px-2 py-2.5 text-center">L</th>
                        <th className="px-2 py-2.5 text-center">D</th>
                        <th className="px-2 py-2.5 text-center font-bold text-fest-deep">Pts</th>
                        <th className="px-3 py-2.5 text-right">{data.metricLabel}</th>
                        <th className="px-4 py-2.5 text-right">Form</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-fest-border/60">
                      {grp.rows.map((row, idx) => {
                        const color = TEAM_COLORS[row.team] || "#D97706";
                        return (
                          <tr key={row.team} className="hover:bg-fest-cream/20">
                            <td className="px-4 py-3 font-mono font-bold text-fest-label">
                              {idx + 1}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <TeamLogoBadge teamName={row.team} color={color} size="sm" />
                                <span className="font-semibold text-fest-deep">{row.team}</span>
                              </div>
                            </td>
                            <td className="px-2 py-3 text-center font-mono">{row.played}</td>
                            <td className="px-2 py-3 text-center font-mono text-emerald-700">
                              {row.won}
                            </td>
                            <td className="px-2 py-3 text-center font-mono text-rose-600">
                              {row.lost}
                            </td>
                            <td className="px-2 py-3 text-center font-mono text-slate-500">
                              {row.drawn}
                            </td>
                            <td className="px-2 py-3 text-center font-mono font-bold text-fest-deep">
                              {row.points}
                            </td>
                            <td className="px-3 py-3 text-right font-mono text-[11px] text-fest-label">
                              {row.scored}/{row.conceded}{" "}
                              <span
                                className={
                                  row.diff > 0
                                    ? "font-bold text-emerald-700"
                                    : row.diff < 0
                                    ? "font-bold text-rose-600"
                                    : ""
                                }
                              >
                                ({row.diff > 0 ? `+${row.diff}` : row.diff})
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex gap-1">
                                {row.form.length === 0 ? (
                                  <span className="font-mono text-[10px] text-slate-400">—</span>
                                ) : (
                                  row.form.slice(-5).map((f, fIdx) => (
                                    <span
                                      key={fIdx}
                                      className={`inline-flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px] font-bold text-white ${
                                        f === "W"
                                          ? "bg-emerald-600"
                                          : f === "L"
                                          ? "bg-rose-500"
                                          : "bg-slate-400"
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
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {data.fixtures.map((f, idx) => {
              const card = (
                <div className="rounded-2xl border border-fest-border bg-white p-4 shadow-sm transition hover:border-fest-orange/50">
                  <div className="mb-2 flex items-center justify-between text-[11px] font-mono text-fest-label">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" /> {f.day} · Match {f.matchNo}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        f.matchState === "live" || f.matchState === "toss"
                          ? "bg-rose-500/15 text-rose-600"
                          : f.matchState === "completed"
                          ? "bg-emerald-500/15 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {(f.matchState === "live" || f.matchState === "toss") && (
                        <Radio className="h-2.5 w-2.5 animate-pulse" />
                      )}
                      {f.matchState}
                    </span>
                  </div>
                  <p className="font-display text-sm uppercase tracking-wide text-fest-deep">
                    {f.label}
                  </p>
                  {(f.team1ScoreText || f.team2ScoreText) && (
                    <p className="mt-1 font-mono text-xs font-semibold text-fest-orange">
                      {f.team1ScoreText} — {f.team2ScoreText}
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-fest-label">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" /> {f.time}
                    </span>
                    {f.venue && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" /> {f.venue}
                      </span>
                    )}
                  </div>
                </div>
              );
              return f.matchSlug && data.hasLiveScoring ? (
                <Link
                  key={`${f.matchSlug}-${idx}`}
                  href={`/${data.division}/${data.sportSlug}/${f.matchSlug}`}
                >
                  {card}
                </Link>
              ) : (
                <div key={`${f.label}-${idx}`}>{card}</div>
              );
            })}
          </div>
        )}
      </div>
    </NewUiShell>
  );
}
