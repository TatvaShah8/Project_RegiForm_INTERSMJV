import { matchScores } from "@/lib/mongodb";
import { MATCHES } from "@/data/new-ui/schedule";
import {
  buildMatchSlug,
  computeCarromTotals,
  computeChessTotals,
  computeKhoKhoTotals,
  computePickleballTotals,
  computeRacketTotals,
  computeThrowballTotals,
  computeTugOfWarTotals,
  computeVolleyballTotals,
  type CarromScoreData,
  type ChessScoreData,
  type CricketScoreData,
  type FootballScoreData,
  type KhoKhoScoreData,
  type PickleballScoreData,
  type RacketScoreData,
  type ThrowballScoreData,
  type TugOfWarScoreData,
  type VolleyballScoreData,
} from "@/lib/match-scoring";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SPORT_MAP: Record<string, string> = {
  cricket: "CRICKET",
  football: "FOOTBALL",
  volleyball: "VOLLEYBALL",
  pickleball: "PICKLE BALL",
  "table-tennis": "TABLE TENNIS",
  badminton: "BADMINTON",
  chess: "CHESS",
  carrom: "CARROM",
  "tug-of-war": "TUG OF WAR",
  "kho-kho": "KHO-KHO",
  throwball: "THROW BALL",
};

function summarizeDoc(
  sportUpper: string,
  doc: Record<string, unknown>,
  team1: string,
  team2: string
): { score: string; winner?: string; note?: string } | null {
  if (sportUpper === "CRICKET" && doc.cricket) {
    const c = doc.cricket as CricketScoreData;
    if (!c.team1 || !c.team2 || c.matchState === "upcoming") return null;
    const t1 = c.team1.yetToBat ? "Yet to bat" : `${c.team1.runs}/${c.team1.wickets} (${c.team1.overs})`;
    const t2 = c.team2.yetToBat ? "Yet to bat" : `${c.team2.runs}/${c.team2.wickets} (${c.team2.overs})`;
    const winner =
      c.matchState === "completed"
        ? c.winnerSide === "team1"
          ? team1
          : c.winnerSide === "team2"
          ? team2
          : undefined
        : undefined;
    return { score: `${t1} vs ${t2}`, winner, note: c.summaryNote };
  }

  if (sportUpper === "FOOTBALL" && doc.football) {
    const fb = doc.football as FootballScoreData;
    if (fb.matchState === "upcoming") return null;
    const g1 = (fb.team1Half1 ?? 0) + (fb.team1Half2 ?? 0);
    const g2 = (fb.team2Half1 ?? 0) + (fb.team2Half2 ?? 0);
    const winner =
      fb.matchState === "completed"
        ? g1 > g2
          ? team1
          : g2 > g1
          ? team2
          : (fb.team1Penalties ?? 0) > (fb.team2Penalties ?? 0)
          ? team1
          : (fb.team2Penalties ?? 0) > (fb.team1Penalties ?? 0)
          ? team2
          : undefined
        : undefined;
    return { score: `${g1} - ${g2}`, winner, note: fb.summaryNote };
  }

  if (sportUpper === "CHESS" && doc.chess) {
    const ch = doc.chess as ChessScoreData;
    if (ch.matchState === "upcoming") return null;
    const t = computeChessTotals(ch.boards ?? []);
    const winner =
      ch.matchState === "completed"
        ? t.team1Points > t.team2Points
          ? team1
          : t.team2Points > t.team1Points
          ? team2
          : undefined
        : undefined;
    return { score: `${t.team1Points} - ${t.team2Points}`, winner, note: ch.summaryNote };
  }

  if (sportUpper === "CARROM" && doc.carrom) {
    const ca = doc.carrom as CarromScoreData;
    if (ca.matchState === "upcoming") return null;
    const t = computeCarromTotals(ca.rounds ?? []);
    const winner =
      ca.matchState === "completed"
        ? t.team1Rounds > t.team2Rounds
          ? team1
          : t.team2Rounds > t.team1Rounds
          ? team2
          : undefined
        : undefined;
    return { score: `${t.team1Rounds} - ${t.team2Rounds} Rnds`, winner, note: ca.summaryNote };
  }

  if (sportUpper === "TUG OF WAR" && doc.tugOfWar) {
    const tw = doc.tugOfWar as TugOfWarScoreData;
    if (tw.matchState === "upcoming") return null;
    const t = computeTugOfWarTotals(tw.sets ?? []);
    const winner =
      tw.matchState === "completed"
        ? t.team1Sets > t.team2Sets
          ? team1
          : t.team2Sets > t.team1Sets
          ? team2
          : undefined
        : undefined;
    return { score: `${t.team1Sets} - ${t.team2Sets} Sets`, winner, note: tw.summaryNote };
  }

  if (sportUpper === "PICKLE BALL" && doc.pickleball) {
    const pb = doc.pickleball as PickleballScoreData;
    if (pb.matchState === "upcoming") return null;
    const t = computePickleballTotals(pb.rounds ?? []);
    const winner =
      pb.matchState === "completed"
        ? t.team1Rounds > t.team2Rounds
          ? team1
          : t.team2Rounds > t.team1Rounds
          ? team2
          : undefined
        : undefined;
    return { score: `${t.team1Rounds} - ${t.team2Rounds} Rnds`, winner, note: pb.summaryNote };
  }

  if (sportUpper === "THROW BALL" && doc.throwball) {
    const tb = doc.throwball as ThrowballScoreData;
    if (tb.matchState === "upcoming") return null;
    const t = computeThrowballTotals(tb.sets ?? []);
    const winner =
      tb.matchState === "completed"
        ? t.team1Sets > t.team2Sets
          ? team1
          : t.team2Sets > t.team1Sets
          ? team2
          : undefined
        : undefined;
    return { score: `${t.team1Sets} - ${t.team2Sets} Sets`, winner, note: tb.summaryNote };
  }

  if ((sportUpper === "TABLE TENNIS" || sportUpper === "BADMINTON") && (doc.tableTennis || doc.badminton)) {
    const rk = (sportUpper === "TABLE TENNIS" ? doc.tableTennis : doc.badminton) as RacketScoreData | undefined;
    if (!rk || rk.matchState === "upcoming") return null;
    const t = computeRacketTotals(rk.sets ?? []);
    const winner =
      rk.matchState === "completed"
        ? t.team1Sets > t.team2Sets
          ? team1
          : t.team2Sets > t.team1Sets
          ? team2
          : undefined
        : undefined;
    return { score: `${t.team1Sets} - ${t.team2Sets} Sets`, winner, note: rk.summaryNote };
  }

  if (sportUpper === "VOLLEYBALL" && doc.volleyball) {
    const vb = doc.volleyball as VolleyballScoreData;
    if (vb.matchState === "upcoming") return null;
    const t = computeVolleyballTotals(vb.sets ?? []);
    const winner =
      vb.matchState === "completed"
        ? t.team1Sets > t.team2Sets
          ? team1
          : t.team2Sets > t.team1Sets
          ? team2
          : undefined
        : undefined;
    return { score: `${t.team1Sets} - ${t.team2Sets} Sets`, winner, note: vb.summaryNote };
  }

  if (sportUpper === "KHO-KHO" && doc.khoKho) {
    const kk = doc.khoKho as KhoKhoScoreData;
    if (kk.matchState === "upcoming") return null;
    const t = computeKhoKhoTotals(kk.turns ?? []);
    const winner =
      kk.matchState === "completed"
        ? t.team1Points > t.team2Points
          ? team1
          : t.team2Points > t.team1Points
          ? team2
          : undefined
        : undefined;
    return { score: `${t.team1Points} - ${t.team2Points} Pts`, winner, note: kk.summaryNote };
  }

  return null;
}

export async function GET() {
  const results: Record<string, { score: string; winner?: string; note?: string }> = {};
  try {
    const col = await matchScores();
    const docs = await col.find({}).toArray();
    const byKey = new Map<string, Record<string, unknown>>();
    for (const d of docs) {
      if (typeof d.matchKey === "string") {
        byKey.set(d.matchKey, d as Record<string, unknown>);
      }
    }

    for (const m of MATCHES) {
      const sportUpper = SPORT_MAP[m.sport] ?? m.sport.toUpperCase();
      const slug = buildMatchSlug(m.a, m.b, 1);
      const key = `${m.category}:${sportUpper}:${slug}`;
      const doc = byKey.get(key);
      if (doc) {
        const sum = summarizeDoc(sportUpper, doc, m.a, m.b);
        if (sum) results[m.id] = sum;
      }
    }
  } catch {
    // Return empty results cleanly if DB is unavailable
  }

  return Response.json(
    {
      updatedAt: new Date().toISOString(),
      results,
      overrides: {},
      notices: [],
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
