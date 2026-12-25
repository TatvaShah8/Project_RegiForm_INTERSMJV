import { buildMatchKey, canonicalTeamName, findScheduleMatchBySlug, NEW_UI_SPORT_TO_CANONICAL } from "@/lib/match-scoring-server";
import { getLiveSchedule } from "@/lib/schedule-server";
import { matchScores } from "@/lib/mongodb";
import { MATCHES } from "@/data/new-ui/schedule";
import {
  slugifyPart,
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

// Avoid transferring rosters, photos and delivery histories on each poll.
const fields = {
  cricket: ["team1", "team2", "winnerSide"],
  football: ["team1Half1", "team1Half2", "team2Half1", "team2Half2", "team1Penalties", "team2Penalties", "winner"],
  chess: ["boards"], carrom: ["rounds"], pickleball: ["rounds"], khoKho: ["turns", "winnerSide"],
  tugOfWar: ["sets"], throwball: ["sets"], tableTennis: ["sets"], badminton: ["sets"], volleyball: ["sets"],
};
const projection: Record<string, number> = { matchKey: 1 };
for (const [sport, keys] of Object.entries(fields)) {
  for (const key of ["matchState", "summaryNote", ...keys]) projection[`${sport}.${key}`] = 1;
}

function summarizeDoc(
  sportUpper: string,
  doc: Record<string, unknown>,
  team1: string,
  team2: string,
  reversed: boolean
): { score: string; completed: boolean; winner?: string; note?: string } | null {
  function score(a: string | number, b: string | number, suffix = "", separator = " - ") {
    return (reversed ? [b, a] : [a, b]).join(separator) + suffix;
  }

  function leader(a: number, b: number) {
    return a > b ? team1 : b > a ? team2 : undefined;
  }

  if (sportUpper === "CRICKET" && doc.cricket) {
    const c = doc.cricket as CricketScoreData;
    if (!c.team1 || !c.team2 || c.matchState === "upcoming") return null;
    const t1 = c.team1.yetToBat ? "Yet to bat" : `${c.team1.runs}/${c.team1.wickets} (${c.team1.overs})`;
    const t2 = c.team2.yetToBat ? "Yet to bat" : `${c.team2.runs}/${c.team2.wickets} (${c.team2.overs})`;
    const byRuns = !c.team1.yetToBat && !c.team2.yetToBat
      ? leader(c.team1.runs, c.team2.runs) : undefined;
    const winner = c.matchState !== "completed" ? undefined
      : c.winnerSide === "team1" ? team1
      : c.winnerSide === "team2" ? team2
      : c.winnerSide ? undefined : byRuns;
    return { score: score(t1, t2, "", " vs "), completed: c.matchState === "completed", winner, note: c.summaryNote };
  }

  if (sportUpper === "FOOTBALL" && doc.football) {
    const fb = doc.football as FootballScoreData;
    if (fb.matchState === "upcoming") return null;
    const g1 = (fb.team1Half1 ?? 0) + (fb.team1Half2 ?? 0);
    const g2 = (fb.team2Half1 ?? 0) + (fb.team2Half2 ?? 0);
    const winner = fb.matchState !== "completed" ? undefined
      : fb.winner === "team1" ? team1
      : fb.winner === "team2" ? team2
      : fb.winner === "draw" ? undefined
      : leader(g1, g2) ?? leader(fb.team1Penalties ?? 0, fb.team2Penalties ?? 0);
    return { score: score(g1, g2), completed: fb.matchState === "completed", winner, note: fb.summaryNote };
  }

  if (sportUpper === "CHESS" && doc.chess) {
    const ch = doc.chess as ChessScoreData;
    if (ch.matchState === "upcoming") return null;
    const t = computeChessTotals(ch.boards ?? []);
    const winner = ch.matchState === "completed" ? leader(t.team1Points, t.team2Points) : undefined;
    return { score: score(t.team1Points, t.team2Points), completed: ch.matchState === "completed", winner, note: ch.summaryNote };
  }

  if (sportUpper === "CARROM" && doc.carrom) {
    const ca = doc.carrom as CarromScoreData;
    if (ca.matchState === "upcoming") return null;
    const t = computeCarromTotals(ca.rounds ?? []);
    const winner = ca.matchState === "completed" ? leader(t.team1Rounds, t.team2Rounds) : undefined;
    return { score: score(t.team1Rounds, t.team2Rounds, " Rnds"), completed: ca.matchState === "completed", winner, note: ca.summaryNote };
  }

  if (sportUpper === "TUG OF WAR" && doc.tugOfWar) {
    const tw = doc.tugOfWar as TugOfWarScoreData;
    if (tw.matchState === "upcoming") return null;
    const t = computeTugOfWarTotals(tw.sets ?? []);
    const winner = tw.matchState === "completed" ? leader(t.team1Sets, t.team2Sets) : undefined;
    return { score: score(t.team1Sets, t.team2Sets, " Sets"), completed: tw.matchState === "completed", winner, note: tw.summaryNote };
  }

  if (sportUpper === "PICKLE BALL" && doc.pickleball) {
    const pb = doc.pickleball as PickleballScoreData;
    if (pb.matchState === "upcoming") return null;
    const t = computePickleballTotals(pb.rounds ?? []);
    const winner = pb.matchState === "completed" ? leader(t.team1Rounds, t.team2Rounds) : undefined;
    return { score: score(t.team1Rounds, t.team2Rounds, " Rnds"), completed: pb.matchState === "completed", winner, note: pb.summaryNote };
  }

  if (sportUpper === "THROW BALL" && doc.throwball) {
    const tb = doc.throwball as ThrowballScoreData;
    if (tb.matchState === "upcoming") return null;
    const t = computeThrowballTotals(tb.sets ?? []);
    const winner = tb.matchState === "completed" ? leader(t.team1Sets, t.team2Sets) : undefined;
    return { score: score(t.team1Sets, t.team2Sets, " Sets"), completed: tb.matchState === "completed", winner, note: tb.summaryNote };
  }

  if ((sportUpper === "TABLE TENNIS" || sportUpper === "BADMINTON") && (doc.tableTennis || doc.badminton)) {
    const rk = (sportUpper === "TABLE TENNIS" ? doc.tableTennis : doc.badminton) as RacketScoreData | undefined;
    if (!rk || rk.matchState === "upcoming") return null;
    const t = computeRacketTotals(rk.sets ?? []);
    const winner = rk.matchState === "completed" ? leader(t.team1Sets, t.team2Sets) : undefined;
    return { score: score(t.team1Sets, t.team2Sets, " Sets"), completed: rk.matchState === "completed", winner, note: rk.summaryNote };
  }

  if (sportUpper === "VOLLEYBALL" && doc.volleyball) {
    const vb = doc.volleyball as VolleyballScoreData;
    if (vb.matchState === "upcoming") return null;
    const t = computeVolleyballTotals(vb.sets ?? []);
    const winner = vb.matchState === "completed" ? leader(t.team1Sets, t.team2Sets) : undefined;
    return { score: score(t.team1Sets, t.team2Sets, " Sets"), completed: vb.matchState === "completed", winner, note: vb.summaryNote };
  }

  if (sportUpper === "KHO-KHO" && doc.khoKho) {
    const kk = doc.khoKho as KhoKhoScoreData;
    if (kk.matchState === "upcoming") return null;
    const t = computeKhoKhoTotals(kk.turns ?? []);
    const winner = kk.matchState !== "completed" ? undefined
      : kk.winnerSide === "team1" ? team1
      : kk.winnerSide === "team2" ? team2
      : kk.winnerSide === "tie" ? undefined : leader(t.team1Points, t.team2Points);
    return { score: score(t.team1Points, t.team2Points, " Pts"), completed: kk.matchState === "completed", winner, note: kk.summaryNote };
  }

  return null;
}

// Share one short-lived snapshot across spectators polling the same public feed.
let snapshot: ReturnType<typeof readOverview> | undefined;
let expires = 0;

export async function GET() {
  if (!snapshot || Date.now() >= expires) {
    expires = Infinity;
    snapshot = readOverview().finally(() => { expires = Date.now() + 1000; });
  }
  const payload = await snapshot;
  return Response.json(payload ?? { error: "Scores temporarily unavailable" }, {
    status: payload ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}

async function readOverview() {
  const results: Record<string, { score: string; completed: boolean; winner?: string; note?: string }> = {};
  try {
    const col = await matchScores();
    const [docs, boys, girls] = await Promise.all([
      col.find({}, { projection }).toArray(),
      getLiveSchedule("boys"),
      getLiveSchedule("girls"),
    ]);
    const byKey = new Map<string, Record<string, unknown>>();
    for (const d of docs) {
      if (typeof d.matchKey === "string") {
        byKey.set(d.matchKey, d as Record<string, unknown>);
      }
    }

    for (const m of MATCHES) {
      const sport = NEW_UI_SPORT_TO_CANONICAL[m.sport];
      if (!sport) continue;
      const lookup = await findScheduleMatchBySlug(
        m.category, sport, buildMatchSlug(m.a, m.b, m.id),
        m.category === "boys" ? boys : girls
      );
      if (!lookup) continue;
      const doc = byKey.get(buildMatchKey(m.category, lookup.sport, lookup.matchSlug));
      if (!doc) continue;
      const reversed = slugifyPart(canonicalTeamName(m.a)) === slugifyPart(lookup.team2Name);
      const sum = summarizeDoc(sport, doc, reversed ? m.b : m.a, reversed ? m.a : m.b, reversed);
      if (sum) results[m.id] = sum;
    }
  } catch {
    return null;
  }
  return { updatedAt: new Date().toISOString(), results, overrides: {}, notices: [] };
}
