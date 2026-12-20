"use client";

import * as React from "react";
import Link from "next/link";
import { ExternalLink, Trophy } from "lucide-react";
import { type AdminAccessProfile } from "@/lib/admin-access";
import { MatchCodeGeneratorCard } from "@/components/admin/MatchCodeGeneratorCard";

interface ScoringManagerPanelProps {
  getToken: () => Promise<string>;
  currentAccess: AdminAccessProfile;
}

export function ScoringManagerPanel({
  getToken,
}: ScoringManagerPanelProps) {
  return (
    <div className="space-y-5">
      <MatchCodeGeneratorCard getToken={getToken} />

      <div className="rounded-2xl border border-white/80 bg-white/85 p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-fest-orange" />
            <h3 className="font-display text-lg uppercase text-fest-deep">
              Live Scoring Modules
            </h3>
          </div>
          <Link
            href="/sc-9f3a-7b2e-match-scorer-48kP6"
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-fest-yellow to-fest-orange px-4 py-2 font-display text-xs uppercase tracking-wider text-fest-ink shadow-sm"
          >
            Open Ground Scorer Portal <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-fest-border bg-white p-4">
            <div className="font-display text-base uppercase text-fest-deep">
              ♟️ Chess (Boys &amp; Girls)
            </div>
            <p className="mt-1 text-xs text-fest-label">
              Scan full squad (up to 5), assign Playing 3 to Boards 1–3, record White/Black toss, run 20:00 match clock, and score Win (+1) / Draw (+0.5) / Loss (0).
            </p>
          </div>

          <div className="rounded-xl border border-fest-border bg-white p-4">
            <div className="font-display text-base uppercase text-fest-deep">
              🎯 Carrom (Boys &amp; Girls)
            </div>
            <p className="mt-1 text-xs text-fest-label">
              3-round S–D–S format (10:00 clock per round, max 2 rounds per player). Scan squad, assign Singles/Doubles, record points &amp; round winners.
            </p>
          </div>

          <div className="rounded-xl border border-fest-border bg-white p-4">
            <div className="font-display text-base uppercase text-fest-deep">
              🪢 Tug of War (Girls)
            </div>
            <p className="mt-1 text-xs text-fest-label">
              Best of 3 sets. Scan squad passes, record Toss &amp; Side choice, select 8 playing players per set (auto-carries forward), and update set winners live.
            </p>
          </div>

          <div className="rounded-xl border border-fest-border bg-white p-4">
            <div className="font-display text-base uppercase text-fest-deep">
              🏏 Cricket (Boys &amp; Girls)
            </div>
            <p className="mt-1 text-xs text-fest-label">
              Boys: 10/12/15 ov (3+3+2+2 / 4+3+3+2 / 4+3+3+3+2), Playing 11, +5 Sub Penalty. Girls: 8/10 ov, Playing 9. Wide +1, NB + Free Hit, Super Over.
            </p>
          </div>

          <div className="rounded-xl border border-fest-border bg-white p-4">
            <div className="font-display text-base uppercase text-fest-deep">
              ⚽ Football (Boys)
            </div>
            <p className="mt-1 text-xs text-fest-label">
              Two 20:00 halves, scan 13 players &amp; pick Playing 8, log Goals, Yellow/Red cards, and 5-kick + Sudden Death Penalty Shootout on ties.
            </p>
          </div>

          <div className="rounded-xl border border-fest-border bg-white p-4">
            <div className="font-display text-base uppercase text-fest-deep">
              🥒 Pickleball (Boys &amp; Girls)
            </div>
            <p className="mt-1 text-xs text-fest-label">
              S–D–S format (11 pts win by 2; Final 3 games each / 9 sets). Scan 5-player squad, assign Singles/Doubles, track serve &amp; live points.
            </p>
          </div>

          <div className="rounded-xl border border-fest-border bg-white p-4">
            <div className="font-display text-base uppercase text-fest-deep">
              🏐 Throwball (Girls)
            </div>
            <p className="mt-1 text-xs text-fest-label">
              Best of 3 sets to 15 points (rally scoring). Scan 10-player squad (7 playing + 3 subs), set toss &amp; serve, and update set points live.
            </p>
          </div>

          <div className="rounded-xl border border-fest-border bg-white p-4">
            <div className="font-display text-base uppercase text-fest-deep">
              🏓 Table Tennis &amp; 🏸 Badminton (Boys &amp; Girls)
            </div>
            <p className="mt-1 text-xs text-fest-label">
              Best of 3 S–D–S sets to 15 points (min 2-pt lead). Scan 5-player squad (3 + 2), assign Singles/Doubles, track serve &amp; live points.
            </p>
          </div>

          <div className="rounded-xl border border-fest-border bg-white p-4">
            <div className="font-display text-base uppercase text-fest-deep">
              🏐 Volleyball (Boys)
            </div>
            <p className="mt-1 text-xs text-fest-label">
              Best of 3 sets to 15 pts (Final: Best of 5 to 15 pts, win by 2). Scan 10-player squad (6 + 4), track timeouts, serve &amp; live points.
            </p>
          </div>

          <div className="rounded-xl border border-fest-border bg-white p-4">
            <div className="font-display text-base uppercase text-fest-deep">
              🏃‍♀️ Kho-Kho (Girls)
            </div>
            <p className="mt-1 text-xs text-fest-label">
              2 turns of 9:00 each (1 runner out = 1 pt). Scan 12-player squad &amp; pick Playing 9, run live 9:00 turn clock, and track chasing points.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
