"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Printer, FileSpreadsheet } from "lucide-react";

type Division = "boys" | "girls";

const BOYS_SPORTS = [
  "CRICKET",
  "FOOTBALL",
  "VOLLEYBALL",
  "PICKLE BALL",
  "TABLE TENNIS",
  "BADMINTON",
  "CARROM",
  "CHESS",
] as const;

const GIRLS_SPORTS = [
  "CRICKET",
  "THROW BALL",
  "TUG OF WAR",
  "KHO-KHO",
  "PICKLE BALL",
  "TABLE TENNIS",
  "BADMINTON",
  "CARROM",
  "CHESS",
] as const;

type SportName = (typeof BOYS_SPORTS)[number] | (typeof GIRLS_SPORTS)[number];

function getSquadSize(division: Division, sport: SportName): number {
  if (sport === "CRICKET") return division === "boys" ? 15 : 12;
  if (sport === "FOOTBALL") return 13;
  if (sport === "KHO-KHO") return 12;
  if (sport === "VOLLEYBALL" || sport === "THROW BALL" || sport === "TUG OF WAR") return 10;
  return 5;
}

function SheetHeader({
  division,
  sport,
  matchNo,
  team1,
  team2,
  venue,
  dateTime,
}: {
  division: Division;
  sport: SportName;
  matchNo: string;
  team1: string;
  team2: string;
  venue: string;
  dateTime: string;
}) {
  return (
    <div className="mb-3 border-b-2 border-black pb-2">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-widest text-slate-600">
            Shri Mahavira Jaina Vidyalaya · SMJV Youth Festival 2026 (Vadodara)
          </div>
          <h2 className="text-lg font-black uppercase tracking-wide text-black">
            {division.toUpperCase()} {sport} — OFFICIAL PHYSICAL SCORE SHEET
          </h2>
        </div>
        <div className="border border-black px-2.5 py-1 text-right text-[10px] font-bold uppercase">
          <div>Match No: {matchNo || "________"}</div>
          <div>Date/Time: {dateTime || "____________"}</div>
        </div>
      </div>

      <div className="mt-2 grid grid-cols-3 gap-2 text-xs font-bold">
        <div className="border border-black px-2 py-1">
          Team A: {team1 || "______________________"}
        </div>
        <div className="border border-black px-2 py-1">
          Team B: {team2 || "______________________"}
        </div>
        <div className="border border-black px-2 py-1">
          Venue: {venue || "________________"}
        </div>
      </div>
    </div>
  );
}

function SquadSignoffTable({
  division,
  sport,
  team1,
  team2,
}: {
  division: Division;
  sport: SportName;
  team1: string;
  team2: string;
}) {
  const count = getSquadSize(division, sport);
  const rows = Array.from({ length: count }, (_, i) => i + 1);
  return (
    <div className="mb-3">
      <div className="mb-1 text-[10px] font-black uppercase tracking-wider text-black">
        Verified Squad Roster (Max {count} Players per Team — Check QR Pass Before Play)
      </div>
      <div className="grid grid-cols-2 gap-2">
        {[team1 || "Team A", team2 || "Team B"].map((label, sideIdx) => (
          <table key={sideIdx} className="w-full border-collapse border border-black text-[9.5px]">
            <thead>
              <tr className="bg-slate-100">
                <th className="w-6 border border-black px-1 py-0.5 text-center">#</th>
                <th className="border border-black px-1.5 py-0.5 text-left">{label} Player Name</th>
                <th className="w-16 border border-black px-1 py-0.5 text-center">GR No.</th>
                <th className="w-10 border border-black px-1 py-0.5 text-center">QR ✓</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((n) => (
                <tr key={n}>
                  <td className="border border-black px-1 py-1 text-center font-bold">{n}</td>
                  <td className="border border-black px-1.5 py-1">&nbsp;</td>
                  <td className="border border-black px-1 py-1">&nbsp;</td>
                  <td className="border border-black px-1 py-1">&nbsp;</td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
    </div>
  );
}

function SignaturesFooter() {
  return (
    <div className="mt-3 border-t border-black pt-2">
      <div className="mb-2 border border-black px-2 py-1.5 text-[10px] font-bold">
        MATCH RESULT / WINNER: _____________________________________________________ &nbsp;&nbsp; MARGIN / SCORE: ____________________
      </div>
      <div className="grid grid-cols-4 gap-2 pt-3 text-center text-[9.5px] font-bold uppercase">
        <div className="border-t border-black pt-1">Team A Captain Sign</div>
        <div className="border-t border-black pt-1">Team B Captain Sign</div>
        <div className="border-t border-black pt-1">Official Scorer Sign</div>
        <div className="border-t border-black pt-1">Umpire / Referee Sign</div>
      </div>
    </div>
  );
}

function CricketInningsBlock({
  inn,
}: {
  inn: 1 | 2;
}) {
  const overs = Array.from({ length: 20 }, (_, i) => i + 1);
  return (
    <div className="border border-black p-2 text-[9.5px]">
      <div className="mb-1.5 flex items-center justify-between font-black uppercase">
        <span>Innings {inn} — Batting Team: ______________________</span>
        <span>Total: _____ / ___ (_____ Ov)</span>
      </div>
      <div className="grid grid-cols-5 gap-1">
        {overs.map((ov) => (
          <div key={ov} className="border border-black p-1">
            <div className="flex justify-between border-b border-slate-400 pb-0.5 text-[8.5px] font-bold">
              <span>Ov {ov}</span>
              <span>Bwl: ________</span>
            </div>
            {/* Main 6 legal balls */}
            <div className="mt-1 grid grid-cols-6 gap-0.5 text-center text-[8px]">
              {[1, 2, 3, 4, 5, 6].map((b) => (
                <div key={`m-${b}`} className="h-4 border border-black"></div>
              ))}
            </div>
            {/* 6 extra ball spaces below main balls (Wides / No-Balls) */}
            <div className="mt-0.5 grid grid-cols-6 gap-0.5 text-center text-[8px]">
              {[1, 2, 3, 4, 5, 6].map((b) => (
                <div key={`e-${b}`} className="h-3.5 border border-dashed border-slate-500"></div>
              ))}
            </div>
            <div className="mt-0.5 flex justify-between text-[8px]">
              <span>Ext: ____</span>
              <span>Tot: ____</span>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <table className="w-full border-collapse border border-black text-[8.5px]">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-black px-1 text-left">Batter</th>
              <th className="w-16 border border-black px-1">How Out</th>
              <th className="w-8 border border-black px-1">R</th>
              <th className="w-8 border border-black px-1">B</th>
              <th className="w-7 border border-black px-1">4s</th>
              <th className="w-7 border border-black px-1">6s</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 8 }, (_, i) => (
              <tr key={i}>
                <td className="border border-black py-1.5">&nbsp;</td>
                <td className="border border-black">&nbsp;</td>
                <td className="border border-black">&nbsp;</td>
                <td className="border border-black">&nbsp;</td>
                <td className="border border-black">&nbsp;</td>
                <td className="border border-black">&nbsp;</td>
              </tr>
            ))}
          </tbody>
        </table>
        <table className="w-full border-collapse border border-black text-[8.5px]">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-black px-1 text-left">Bowler</th>
              <th className="w-8 border border-black px-1">O</th>
              <th className="w-8 border-black px-1">R</th>
              <th className="w-8 border-black px-1">W</th>
              <th className="w-8 border border-black px-1">Wd</th>
              <th className="w-8 border border-black px-1">NB</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 8 }, (_, i) => (
              <tr key={i}>
                <td className="border border-black py-1.5">&nbsp;</td>
                <td className="border border-black">&nbsp;</td>
                <td className="border border-black">&nbsp;</td>
                <td className="border border-black">&nbsp;</td>
                <td className="border border-black">&nbsp;</td>
                <td className="border border-black">&nbsp;</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FootballBody() {
  return (
    <div className="space-y-2.5 text-[10px]">
      <div className="grid grid-cols-3 gap-2 border border-black p-1.5 font-bold">
        <div>Toss Won By: _________________</div>
        <div>Opted: [ ] Kick-Off &nbsp; [ ] Side</div>
        <div>Half 1 (____ - ____) · Half 2 (____ - ____)</div>
      </div>

      <table className="w-full border-collapse border border-black text-[9.5px]">
        <thead>
          <tr className="bg-slate-100">
            <th className="w-12 border border-black px-1 py-1">Half</th>
            <th className="w-12 border border-black px-1 py-1">Min</th>
            <th className="w-24 border border-black px-1 py-1">Team</th>
            <th className="w-24 border border-black px-1 py-1">Event (Goal/Y/R/Sub)</th>
            <th className="border border-black px-1.5 py-1 text-left">Player Name (Scorer / Card / Sub In)</th>
            <th className="border border-black px-1.5 py-1 text-left">Sub Out (if Sub)</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: 12 }, (_, i) => (
            <tr key={i}>
              <td className="border border-black py-1.5">&nbsp;</td>
              <td className="border border-black">&nbsp;</td>
              <td className="border border-black">&nbsp;</td>
              <td className="border border-black">&nbsp;</td>
              <td className="border border-black">&nbsp;</td>
              <td className="border border-black">&nbsp;</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="grid grid-cols-2 gap-2">
        <div className="border border-black p-2">
          <div className="mb-1 font-black uppercase">Penalty Shootout (5 Kicks + Sudden Death)</div>
          <div className="space-y-1 text-[9.5px]">
            <div>Team A: [ 1 ] [ 2 ] [ 3 ] [ 4 ] [ 5 ] | SD: [ ] [ ] &nbsp; Total: ____</div>
            <div>Team B: [ 1 ] [ 2 ] [ 3 ] [ 4 ] [ 5 ] | SD: [ ] [ ] &nbsp; Total: ____</div>
          </div>
        </div>
        <div className="border border-black p-2">
          <div className="mb-1 font-black uppercase">Post-Match Awards (Mandatory)</div>
          <div className="space-y-1 text-[9.5px] font-bold">
            <div>Best Defender: _________________________________</div>
            <div>Best Goalkeeper: _______________________________</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function RacketOrCarromNineSetBody({ sport }: { sport: "TABLE TENNIS" | "CARROM" }) {
  const isCarrom = sport === "CARROM";
  return (
    <div className="space-y-2.5 text-[10px]">
      <div className="border border-black p-1.5 font-bold">
        {isCarrom
          ? "Format: 3 Games (G1 Singles, G2 Doubles, G3 Singles) × Best of 3 Sets = 9 Sets · 10:00 Timer per Set · Record Loser Coins Left · Min 3 Distinct Players Rule (Same player cannot play both Singles)."
          : "Format: 3 Games (G1 Singles, G2 Doubles, G3 Singles) × Best of 3 Sets = 9 Sets · Singles: 11 Pts (serve changes every 2 pts) · Doubles: 21 Pts (serve changes every 5 pts) · Min 3 Distinct Players Rule."}
      </div>
      {!isCarrom && (
        <div className="border border-black p-1.5 font-bold">
          Toss Won By: ______________________ &nbsp;&nbsp; Opted: [ ] Serve &nbsp; [ ] Court / Receive
        </div>
      )}
      {isCarrom && (
        <div className="border border-black p-1.5 font-bold">
          Toss Won By: ______________________ &nbsp;&nbsp; Decision: ______________________
        </div>
      )}

      {([
        { g: 1, fmt: "Singles (1v1)" },
        { g: 2, fmt: "Doubles (2v2)" },
        { g: 3, fmt: "Singles (1v1)" },
      ] as const).map(({ g, fmt }) => (
        <div key={g} className="border border-black p-2">
          <div className="mb-1 flex flex-wrap justify-between gap-2 font-black uppercase">
            <span>Game {g} · {fmt}</span>
            <span>Team A Player(s): ______________________ | Team B Player(s): ______________________</span>
          </div>
          <table className="w-full border-collapse border border-black text-[9.5px]">
            <thead>
              <tr className="bg-slate-100">
                <th className="w-14 border border-black px-1 py-0.5">Set</th>
                <th className="border border-black px-1 py-0.5">
                  {isCarrom ? "10:00 Clock Used" : "Initial Server"}
                </th>
                <th className="border border-black px-1 py-0.5">
                  {isCarrom ? "Loser Coins Left on Board" : "Points (Team A – Team B)"}
                </th>
                <th className="w-28 border border-black px-1 py-0.5">Set Winner</th>
              </tr>
            </thead>
            <tbody>
              {[1, 2, 3].map((s) => (
                <tr key={s}>
                  <td className="border border-black px-1 py-1.5 text-center font-bold">Set {s}</td>
                  <td className="border border-black px-1 py-1.5">&nbsp;</td>
                  <td className="border border-black px-1 py-1.5">&nbsp;</td>
                  <td className="border border-black px-1 py-1.5">&nbsp;</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-1 text-right text-[9.5px] font-bold">
            Game {g} Winner: _______________________ (Sets: ___ – ___)
          </div>
        </div>
      ))}
    </div>
  );
}

function SdsRacketBody({ sport }: { sport: "PICKLE BALL" | "BADMINTON" }) {
  return (
    <div className="space-y-2.5 text-[10px]">
      <div className="border border-black p-1.5 font-bold">
        Toss Won By: ______________________ &nbsp;&nbsp; Opted: [ ] Serve &nbsp; [ ] Court Side &nbsp;&nbsp;
        <span className="font-normal">
          (Rule: Each player plays at most 1 Singles &amp; 1 Doubles — no player in both Singles rounds.)
        </span>
      </div>
      <div className="border border-black p-1.5 text-[9.5px] font-semibold">
        {sport === "PICKLE BALL"
          ? "Scoring: Singles = 11 Pts (Win by 2) · Doubles = 21 Pts (Win by 2) · League/SF: 1 Game per round · Final: Best of 3 Sets per round (9 sets total)."
          : "Scoring: Best of 3 rounds (S–D–S), 15 Points per set (Win by 2; cap at 20)."}
      </div>
      <table className="w-full border-collapse border border-black text-[9.5px]">
        <thead>
          <tr className="bg-slate-100">
            <th className="w-24 border border-black px-1 py-1">Round</th>
            <th className="border border-black px-1.5 py-1 text-left">Team A Player(s)</th>
            <th className="border border-black px-1.5 py-1 text-left">Team B Player(s)</th>
            <th className="w-28 border border-black px-1 py-1">Set Scores</th>
            <th className="w-24 border border-black px-1 py-1">Winner</th>
          </tr>
        </thead>
        <tbody>
          {["R1 · Singles", "R2 · Doubles", "R3 · Singles"].map((label) => (
            <tr key={label}>
              <td className="border border-black px-1.5 py-3 font-bold">{label}</td>
              <td className="border border-black px-1.5 py-3">&nbsp;</td>
              <td className="border border-black px-1.5 py-3">&nbsp;</td>
              <td className="border border-black px-1.5 py-3">&nbsp;</td>
              <td className="border border-black px-1.5 py-3">&nbsp;</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SetPointsBody({ sport }: { sport: "VOLLEYBALL" | "THROW BALL" }) {
  const sets = sport === "VOLLEYBALL" ? [1, 2, 3, 4, 5] : [1, 2, 3];
  const pointBoxes = Array.from({ length: sport === "THROW BALL" ? 15 : 25 }, (_, i) => i + 1);
  return (
    <div className="space-y-2.5 text-[10px]">
      <div className="border border-black p-1.5 font-bold">
        Toss Won By: ______________________ &nbsp; Opted: [ ] Serve &nbsp; [ ] Court Side &nbsp;|&nbsp;{" "}
        {sport === "VOLLEYBALL"
          ? "League/SF: Bo3 (25 pts) · Final: Bo5 (15 pts)"
          : "Best of 3 Sets · 15 Points per Set (Win by 2)"}
      </div>
      <table className="w-full border-collapse border border-black text-[9.5px]">
        <thead>
          <tr className="bg-slate-100">
            <th className="w-14 border border-black px-1 py-1">Set</th>
            <th className="w-20 border border-black px-1 py-1">Team</th>
            <th className="border border-black px-1.5 py-1 text-left">Running Points &amp; Timeouts</th>
            <th className="w-20 border border-black px-1 py-1">Score (A–B)</th>
            <th className="w-24 border border-black px-1 py-1">Set Winner</th>
          </tr>
        </thead>
        <tbody>
          {sets.map((s) => (
            <React.Fragment key={s}>
              <tr>
                <td rowSpan={2} className="border border-black px-1 py-2 text-center font-bold">
                  <div>Set {s}</div>
                  <div className="mt-1 text-[8px] font-normal text-slate-600">Srv: ____</div>
                </td>
                <td className="border border-black px-1.5 py-2 font-bold">Team A</td>
                <td className="border border-black px-1.5 py-1.5">
                  <div className="flex flex-wrap gap-0.5">
                    {pointBoxes.map((pt) => (
                      <span
                        key={`a-${pt}`}
                        className="inline-flex h-4 w-4 items-center justify-center border border-slate-400 text-[7.5px]"
                      >
                        {pt}
                      </span>
                    ))}
                  </div>
                </td>
                <td rowSpan={2} className="border border-black px-1 py-2 text-center font-bold">
                  ___ – ___
                </td>
                <td rowSpan={2} className="border border-black px-1 py-2">
                  &nbsp;
                </td>
              </tr>
              <tr>
                <td className="border border-black px-1.5 py-2 font-bold">Team B</td>
                <td className="border border-black px-1.5 py-1.5">
                  <div className="flex flex-wrap gap-0.5">
                    {pointBoxes.map((pt) => (
                      <span
                        key={`b-${pt}`}
                        className="inline-flex h-4 w-4 items-center justify-center border border-slate-400 text-[7.5px]"
                      >
                        {pt}
                      </span>
                    ))}
                  </div>
                </td>
              </tr>
            </React.Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ChessBody() {
  return (
    <div className="space-y-2.5 text-[10px]">
      <div className="border border-black p-1.5 font-bold">
        3 Boards (1v1 each) · 20:00 Clock per Board · Win = +1 Pt · Draw = +0.5 Pt · First to 2.0 Pts (or higher total) wins.
      </div>
      <table className="w-full border-collapse border border-black text-[9.5px]">
        <thead>
          <tr className="bg-slate-100">
            <th className="w-16 border border-black px-1 py-1">Board</th>
            <th className="border border-black px-1.5 py-1 text-left">Team A Player</th>
            <th className="border border-black px-1.5 py-1 text-left">Team B Player</th>
            <th className="w-24 border border-black px-1 py-1">White Pieces</th>
            <th className="w-28 border border-black px-1 py-1">Result (1-0 / 0-1 / ½-½)</th>
          </tr>
        </thead>
        <tbody>
          {[1, 2, 3].map((b) => (
            <tr key={b}>
              <td className="border border-black px-1 py-3.5 text-center font-bold">Board {b}</td>
              <td className="border border-black px-1.5 py-3.5">&nbsp;</td>
              <td className="border border-black px-1.5 py-3.5">&nbsp;</td>
              <td className="border border-black px-1 py-3.5 text-center">[ ] A &nbsp; [ ] B</td>
              <td className="border border-black px-1 py-3.5">&nbsp;</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="border border-black p-1.5 text-right font-bold">
        Total Match Points — Team A: ______ &nbsp;&nbsp; Team B: ______
      </div>
    </div>
  );
}

function KhoKhoBody() {
  const pointBoxes = Array.from({ length: 20 }, (_, i) => i + 1);
  return (
    <div className="space-y-2.5 text-[10px]">
      <div className="border border-black p-1.5 font-bold">
        Toss Won By: ______________________ &nbsp; Opted: [ ] Chase &nbsp; [ ] Defend &nbsp;|&nbsp; 9 Chasers + 3 Runners at a time
      </div>
      <table className="w-full border-collapse border border-black text-[9.5px]">
        <thead>
          <tr className="bg-slate-100">
            <th className="w-16 border border-black px-1 py-1">Turn</th>
            <th className="w-28 border border-black px-1 py-1">Chasing Team</th>
            <th className="border border-black px-1.5 py-1 text-left">Running Points (Runners Out)</th>
            <th className="w-20 border border-black px-1 py-1">Turn Pts</th>
          </tr>
        </thead>
        <tbody>
          {[1, 2, 3, 4].map((t) => (
            <tr key={t}>
              <td className="border border-black px-1 py-2 text-center font-bold">Turn {t}</td>
              <td className="border border-black px-1 py-2">&nbsp;</td>
              <td className="border border-black px-1.5 py-1.5">
                <div className="flex flex-wrap gap-0.5">
                  {pointBoxes.map((pt) => (
                    <span
                      key={`kk-${t}-${pt}`}
                      className="inline-flex h-4 w-4 items-center justify-center border border-slate-400 text-[7.5px]"
                    >
                      {pt}
                    </span>
                  ))}
                </div>
              </td>
              <td className="border border-black px-1 py-2">&nbsp;</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TugOfWarBody() {
  return (
    <div className="space-y-2.5 text-[10px]">
      <div className="border border-black p-1.5 font-bold">
        8 Players on Rope + 2 Substitutes · End / Side Toss Winner: ______________________
      </div>
      <table className="w-full border-collapse border border-black text-[9.5px]">
        <thead>
          <tr className="bg-slate-100">
            <th className="w-20 border border-black px-1 py-1">Pull / Round</th>
            <th className="border border-black px-1.5 py-1 text-left">Fouls / Warnings / Notes</th>
            <th className="w-28 border border-black px-1 py-1">Pull Winner</th>
          </tr>
        </thead>
        <tbody>
          {[1, 2, 3].map((p) => (
            <tr key={p}>
              <td className="border border-black px-1 py-3 text-center font-bold">Pull {p}</td>
              <td className="border border-black px-1.5 py-3">&nbsp;</td>
              <td className="border border-black px-1 py-3">&nbsp;</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ScoreSheetPage({
  division,
  sport,
  matchNo,
  team1,
  team2,
  venue,
  dateTime,
}: {
  division: Division;
  sport: SportName;
  matchNo: string;
  team1: string;
  team2: string;
  venue: string;
  dateTime: string;
}) {
  if (sport === "CRICKET") {
    return (
      <>
        {/* Page 1: Roster + Toss + Innings 1 (20 Overs) */}
        <article className="sheet-page mx-auto mb-6 max-w-[210mm] border border-slate-300 bg-white p-5 text-black shadow-sm print:mb-0 print:border-0 print:p-0 print:shadow-none">
          <SheetHeader
            division={division}
            sport={sport}
            matchNo={matchNo}
            team1={team1}
            team2={team2}
            venue={venue}
            dateTime={dateTime}
          />
          <SquadSignoffTable division={division} sport={sport} team1={team1} team2={team2} />
          <div className="mb-2 grid grid-cols-2 gap-2 border border-black p-1.5 text-[9.5px] font-bold">
            <div>
              Toss Won By: ______________________ &nbsp; Opted: [ ] Bat &nbsp; [ ] Bowl
            </div>
            <div>
              Stage:{" "}
              {division === "boys"
                ? "[ ] League (10 ov · 3+3+2+2)  [ ] SF (12 ov · 4+3+3+2)  [ ] Final (15 ov · 4+3+3+3+2)"
                : "[ ] Prelim (8 ov · Max 3/bowler)  [ ] Final (10 ov · Max 4/bowler)"}
            </div>
          </div>
          <CricketInningsBlock inn={1} />
        </article>

        {/* Page 2: Innings 2 (20 Overs) + Super Over + Signatures */}
        <article className="sheet-page mx-auto mb-6 max-w-[210mm] border border-slate-300 bg-white p-5 text-black shadow-sm print:mb-0 print:border-0 print:p-0 print:shadow-none">
          <SheetHeader
            division={division}
            sport={sport}
            matchNo={matchNo}
            team1={team1}
            team2={team2}
            venue={venue}
            dateTime={dateTime}
          />
          <div className="mb-2 border border-black p-1.5 text-[9.5px] font-bold">
            Target to Win: ________ runs in ________ overs &nbsp;|&nbsp; 1st Innings Boundaries (4s+6s): Team A: ____ · Team B: ____
          </div>
          <CricketInningsBlock inn={2} />
          <div className="mt-2 border border-black p-1.5 text-[9.5px] font-bold">
            SUPER OVER (If Tied): Team A: ____ / __ (4s+6s: __) &nbsp;|&nbsp; Team B: ____ / __ (4s+6s: __)
          </div>
          <SignaturesFooter />
        </article>
      </>
    );
  }

  return (
    <article className="sheet-page mx-auto mb-6 max-w-[210mm] border border-slate-300 bg-white p-5 text-black shadow-sm print:mb-0 print:border-0 print:p-0 print:shadow-none">
      <SheetHeader
        division={division}
        sport={sport}
        matchNo={matchNo}
        team1={team1}
        team2={team2}
        venue={venue}
        dateTime={dateTime}
      />
      <SquadSignoffTable division={division} sport={sport} team1={team1} team2={team2} />
      {sport === "FOOTBALL" && <FootballBody />}
      {(sport === "TABLE TENNIS" || sport === "CARROM") && (
        <RacketOrCarromNineSetBody sport={sport} />
      )}
      {(sport === "PICKLE BALL" || sport === "BADMINTON") && (
        <SdsRacketBody sport={sport} />
      )}
      {(sport === "VOLLEYBALL" || sport === "THROW BALL") && (
        <SetPointsBody sport={sport} />
      )}
      {sport === "CHESS" && <ChessBody />}
      {sport === "KHO-KHO" && <KhoKhoBody />}
      {sport === "TUG OF WAR" && <TugOfWarBody />}
      <SignaturesFooter />
    </article>
  );
}

export function PhysicalScoreSheetsClient() {
  const [division, setDivision] = React.useState<Division>("boys");
  const [sport, setSport] = React.useState<SportName | "ALL">("CRICKET");
  const [matchNo, setMatchNo] = React.useState("");
  const [team1, setTeam1] = React.useState("");
  const [team2, setTeam2] = React.useState("");
  const [venue, setVenue] = React.useState("");
  const [dateTime, setDateTime] = React.useState("");

  const sportsList = division === "boys" ? BOYS_SPORTS : GIRLS_SPORTS;
  const sheetsToRender: readonly SportName[] =
    sport === "ALL" ? sportsList : [sport as SportName];

  return (
    <div className="min-h-screen bg-[#f5efe4] pb-12 print:bg-white print:pb-0">
      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 8mm;
          }
          .sheet-page {
            page-break-after: always;
            break-after: page;
          }
          .sheet-page:last-child {
            page-break-after: auto;
            break-after: auto;
          }
        }
      `}</style>

      {/* Controls Bar (hidden when printing) */}
      <div className="border-b border-[#e3d9cb] bg-white px-4 py-4 print:hidden">
        <div className="mx-auto max-w-5xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Link
                href="/sc-9f3a-7b2e-match-scorer-48kP6"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#e3d9cb] bg-[#faf4e8] px-3 py-1.5 text-xs font-bold text-[#1c1513]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Scorer
              </Link>
              <h1 className="flex items-center gap-2 font-display text-lg uppercase text-[#1c1513]">
                <FileSpreadsheet className="h-5 w-5 text-[#8e1f27]" />
                Physical Scoring Sheets (A4 Print)
              </h1>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#8e1f27] px-4 py-2 text-xs font-bold uppercase tracking-wider text-white shadow-sm hover:opacity-90"
            >
              <Printer className="h-4 w-4" />
              Print / Save PDF
            </button>
          </div>

          <div className="grid gap-2 sm:grid-cols-3 md:grid-cols-6">
            <select
              value={division}
              onChange={(e) => {
                const nextDiv = e.target.value as Division;
                setDivision(nextDiv);
                setSport("ALL");
              }}
              className="rounded-xl border border-[#e3d9cb] bg-white px-3 py-2 text-xs font-bold uppercase"
            >
              <option value="boys">Boys</option>
              <option value="girls">Girls</option>
            </select>
            <select
              value={sport}
              onChange={(e) => setSport(e.target.value as SportName | "ALL")}
              className="rounded-xl border border-[#e3d9cb] bg-white px-3 py-2 text-xs font-bold uppercase"
            >
              <option value="ALL">All {division.toUpperCase()} Sports ({sportsList.length})</option>
              {sportsList.map((sp) => (
                <option key={sp} value={sp}>
                  {sp}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={matchNo}
              onChange={(e) => setMatchNo(e.target.value)}
              placeholder="Match No (optional)"
              className="rounded-xl border border-[#e3d9cb] bg-white px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={team1}
              onChange={(e) => setTeam1(e.target.value)}
              placeholder="Team A (optional)"
              className="rounded-xl border border-[#e3d9cb] bg-white px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={team2}
              onChange={(e) => setTeam2(e.target.value)}
              placeholder="Team B (optional)"
              className="rounded-xl border border-[#e3d9cb] bg-white px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="Venue (optional)"
              className="rounded-xl border border-[#e3d9cb] bg-white px-3 py-2 text-xs"
            />
          </div>
          <input
            type="text"
            value={dateTime}
            onChange={(e) => setDateTime(e.target.value)}
            placeholder="Date & Time (optional, e.g. 24 Dec · 09:00 AM)"
            className="w-full rounded-xl border border-[#e3d9cb] bg-white px-3 py-2 text-xs sm:w-72"
          />
        </div>
      </div>

      {/* Printable Sheets */}
      <div className="px-4 pt-6 print:px-0 print:pt-0">
        {sheetsToRender.map((sp) => (
          <ScoreSheetPage
            key={`${division}-${sp}`}
            division={division}
            sport={sp}
            matchNo={matchNo}
            team1={team1}
            team2={team2}
            venue={venue}
            dateTime={dateTime}
          />
        ))}
      </div>
    </div>
  );
}
