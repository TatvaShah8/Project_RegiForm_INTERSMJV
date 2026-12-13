"use client";

import * as React from "react";
import { Zap } from "lucide-react";
import {
  formatBallsToOvers,
  type CricketInningsDetails,
  type CricketScoreData,
} from "@/lib/match-scoring";

export function CricketScorecardSection({
  cricket,
  team1Name,
  team2Name,
}: {
  cricket: CricketScoreData;
  team1Name: string;
  team2Name: string;
}) {
  const [activeInningsTab, setActiveInningsTab] = React.useState<1 | 2>(
    cricket.innings2 ? 2 : 1
  );

  React.useEffect(() => {
    if (cricket.inningsNumber === 2) setActiveInningsTab(2);
  }, [cricket.inningsNumber]);

  const hasDetails = Boolean(cricket.innings1 || cricket.innings2);
  if (!hasDetails) return null;

  const inn: CricketInningsDetails | undefined =
    activeInningsTab === 2 ? cricket.innings2 : cricket.innings1;

  const currentInn =
    cricket.inningsNumber === 2 ? cricket.innings2 : cricket.innings1;

  return (
    <section className="mb-5 overflow-hidden rounded-2xl border border-slate-800 bg-[#1f2124] text-white shadow-xl">
      {/* Live Crease & Recent Balls Strip */}
      {currentInn && (
        <div className="border-b border-white/10 bg-[#17191c] px-5 py-3.5 md:px-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              {currentInn.currentStriker && (
                <span>
                  <strong className="text-amber-300">
                    {currentInn.currentStriker}*
                  </strong>{" "}
                  {(() => {
                    const b = currentInn.batters.find(
                      (x) => x.name === currentInn.currentStriker
                    );
                    return b ? `${b.runs} (${b.balls})` : "0 (0)";
                  })()}
                </span>
              )}
              {currentInn.currentNonStriker && (
                <span className="text-slate-300">
                  {currentInn.currentNonStriker}{" "}
                  {(() => {
                    const b = currentInn.batters.find(
                      (x) => x.name === currentInn.currentNonStriker
                    );
                    return b ? `${b.runs} (${b.balls})` : "0 (0)";
                  })()}
                </span>
              )}
              {currentInn.currentBowler && (
                <span className="text-sky-300">
                  Bowler: <strong>{currentInn.currentBowler}</strong>{" "}
                  {(() => {
                    const bw = currentInn.bowlers.find(
                      (x) => x.name === currentInn.currentBowler
                    );
                    return bw
                      ? `${bw.wickets}-${bw.runsConceded} (${formatBallsToOvers(bw.legalBalls)})`
                      : "";
                  })()}
                </span>
              )}
            </div>

            {cricket.freeHit && (
              <span className="inline-flex items-center gap-1 rounded bg-rose-600 px-2 py-0.5 font-mono text-[10px] font-bold text-white animate-pulse">
                <Zap className="h-3 w-3" /> FREE HIT
              </span>
            )}
          </div>

          {currentInn.recentBalls.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10px] uppercase text-slate-400">
                Recent:
              </span>
              {currentInn.recentBalls.map((b, i) => (
                <span
                  key={`${b}-${i}`}
                  className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-bold ${
                    b === "W"
                      ? "bg-rose-600 text-white"
                      : b === "4" || b === "6"
                        ? "bg-emerald-600 text-white"
                        : "bg-white/10 text-slate-200"
                  }`}
                >
                  {b}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Innings Tabs */}
      <div className="grid grid-cols-2 border-b border-white/10">
        <button
          type="button"
          onClick={() => setActiveInningsTab(1)}
          className={`border-b-2 px-4 py-3 text-xs font-semibold transition sm:text-sm ${
            activeInningsTab === 1
              ? "border-white text-white"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          1st Innings{" "}
          {cricket.innings1
            ? `(${cricket.innings1.battingTeam === "team1" ? team1Name : team2Name})`
            : ""}
        </button>
        <button
          type="button"
          disabled={!cricket.innings2}
          onClick={() => setActiveInningsTab(2)}
          className={`border-b-2 px-4 py-3 text-xs font-semibold transition disabled:opacity-40 sm:text-sm ${
            activeInningsTab === 2
              ? "border-white text-white"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          2nd Innings{" "}
          {cricket.innings2
            ? `(${cricket.innings2.battingTeam === "team1" ? team1Name : team2Name})`
            : "(Yet to bat)"}
        </button>
      </div>

      {inn && (
        <div className="space-y-5 p-4 md:px-7 md:py-5">
          {/* Batting Table */}
          <div>
            <div className="mb-2 flex items-center justify-between text-xs font-mono uppercase text-slate-400">
              <span>Batting</span>
              <span>
                Extras: {inn.extras.wide + inn.extras.noBall} (Wd {inn.extras.wide}, NB {inn.extras.noBall})
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-[10px] uppercase text-slate-400">
                    <th className="py-2 pr-3">Batter</th>
                    <th className="px-2 py-2 text-right">R</th>
                    <th className="px-2 py-2 text-right">B</th>
                    <th className="px-2 py-2 text-right">4s</th>
                    <th className="px-2 py-2 text-right">6s</th>
                    <th className="pl-2 py-2 text-right">SR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {inn.batters.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-4 text-center text-slate-400">
                        No batting stats recorded yet.
                      </td>
                    </tr>
                  ) : (
                    inn.batters.map((b) => {
                      const sr =
                        b.balls > 0 ? ((b.runs / b.balls) * 100).toFixed(1) : "0.0";
                      return (
                        <tr key={b.name}>
                          <td className="py-2 pr-3">
                            <div className="font-semibold text-white">
                              {b.name}
                              {!b.isOut && b.name === inn.currentStriker ? "*" : ""}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {b.isOut ? b.dismissalText || "out" : "not out"}
                            </div>
                          </td>
                          <td className="px-2 py-2 text-right font-bold text-white">
                            {b.runs}
                          </td>
                          <td className="px-2 py-2 text-right text-slate-300">
                            {b.balls}
                          </td>
                          <td className="px-2 py-2 text-right text-slate-300">
                            {b.fours}
                          </td>
                          <td className="px-2 py-2 text-right text-slate-300">
                            {b.sixes}
                          </td>
                          <td className="pl-2 py-2 text-right font-mono text-slate-400">
                            {sr}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Bowling Table */}
          <div>
            <div className="mb-2 text-xs font-mono uppercase text-slate-400">
              Bowling
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-[10px] uppercase text-slate-400">
                    <th className="py-2 pr-3">Bowler</th>
                    <th className="px-2 py-2 text-right">O</th>
                    <th className="px-2 py-2 text-right">R</th>
                    <th className="px-2 py-2 text-right">W</th>
                    <th className="px-2 py-2 text-right">Wd</th>
                    <th className="pl-2 py-2 text-right">Econ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {inn.bowlers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-4 text-center text-slate-400">
                        No bowling stats recorded yet.
                      </td>
                    </tr>
                  ) : (
                    inn.bowlers.map((bw) => {
                      const oversDec = bw.legalBalls / 6;
                      const econ =
                        oversDec > 0
                          ? (bw.runsConceded / oversDec).toFixed(1)
                          : "0.0";
                      return (
                        <tr key={bw.name}>
                          <td className="py-2 pr-3 font-semibold text-white">
                            {bw.name}
                          </td>
                          <td className="px-2 py-2 text-right text-slate-300">
                            {formatBallsToOvers(bw.legalBalls)}
                          </td>
                          <td className="px-2 py-2 text-right text-slate-300">
                            {bw.runsConceded}
                          </td>
                          <td className="px-2 py-2 text-right font-bold text-amber-300">
                            {bw.wickets}
                          </td>
                          <td className="px-2 py-2 text-right text-slate-400">
                            {bw.wides}
                          </td>
                          <td className="pl-2 py-2 text-right font-mono text-slate-400">
                            {econ}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Super Over Summary */}
      {cricket.superOver?.active && (
        <div className="border-t border-amber-400/30 bg-amber-500/10 px-5 py-3 text-xs text-amber-200 md:px-7">
          <strong>Super Over:</strong> {team1Name}{" "}
          <strong>{cricket.superOver.team1Runs}</strong> vs {team2Name}{" "}
          <strong>{cricket.superOver.team2Runs}</strong>
        </div>
      )}
    </section>
  );
}
