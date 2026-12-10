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

        <div className="grid gap-3 md:grid-cols-2">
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
              🪢 Tug of War (Girls)
            </div>
            <p className="mt-1 text-xs text-fest-label">
              Best of 3 sets. Scan squad passes, record Toss &amp; Side choice, select 8 playing players per set (auto-carries forward), and update set winners live.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
