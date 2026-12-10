import "server-only";
import type { DivisionScope } from "@/lib/admin-access";

export interface ScoringAccessEntry {
  email: string;
  uid?: string;
  name?: string;
  /** Empty array = all divisions ("boys", "girls") */
  genders?: DivisionScope[];
  /** Empty array = all sports (e.g. ["CHESS", "CRICKET"]) */
  sports?: string[];
}

/**
 * ============================================================================
 * SCORING COORDINATORS ALLOWLIST (Server-Only)
 * ============================================================================
 * Anyone listed here can access the Match Scoring Portal
 * (/sc-9f3a-7b2e-match-scorer-48kP6) AND unlock a match once they enter
 * the 6-digit match code generated on the Admin Command Dashboard.
 *
 * HOW TO GIVE SCORING ACCESS IN THIS FILE:
 *   1. Copy an `{ email: "...", name: "...", genders: [], sports: [] }` block below.
 *   2. Paste it inside `SCORING_ACCESS_ALLOWLIST`.
 *   3. Set `email` to their Google/login email (lowercase). `uid` is optional.
 *   4. Optionally restrict `genders` (["boys"] or ["girls"]) and `sports` (["CHESS"]).
 *      Leave empty `[]` for all divisions/sports.
 *   5. Save, commit, push, and restart/redeploy the server.
 *
 * NOTE: You can also grant/revoke scoring access from the Admin Command Dashboard
 *       (/ctrl-8d2f-4b9a-smjv-command-Z7qW3 -> Access Control tab).
 * ============================================================================
 */
export const SCORING_ACCESS_ALLOWLIST: readonly ScoringAccessEntry[] = [
  {
    email: "shahheet65@gmail.com",
    uid: "WbCr3JVhsCWwYMUoRZRwkHV2O2G3",
    name: "Heet Shah (Root Scorer)",
    genders: [],
    sports: [],
  },
];

export function findScoringAllowlistEntry(
  uid?: string | null,
  email?: string | null
): ScoringAccessEntry | null {
  const cleanEmail = (email ?? "").trim().toLowerCase();
  return (
    SCORING_ACCESS_ALLOWLIST.find(
      (entry) =>
        (uid && entry.uid && entry.uid === uid) ||
        (cleanEmail !== "" && entry.email.trim().toLowerCase() === cleanEmail)
    ) ?? null
  );
}
