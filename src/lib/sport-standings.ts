import type { DivisionScope } from "@/lib/admin-access";
import { matchScores } from "@/lib/mongodb";
import { getLiveSchedule } from "@/lib/schedule-server";
import {
  buildMatchSlug,
  computeCarromTotals,
  computeChessTotals,
  computeKhoKhoTotals,
  computePickleballTotals,
  computeRacketTotals,
  computeTableTennisTotals,
  computeThrowballTotals,
  computeTugOfWarTotals,
  computeVolleyballTotals,
  parseVsTeams,
  slugifyPart,
  type CarromScoreData,
  type ChessScoreData,
  type FootballScoreData,
  type KhoKhoScoreData,
  type PickleballScoreData,
  type RacketScoreData,
  type ThrowballScoreData,
  type TugOfWarScoreData,
  type VolleyballScoreData,
} from "@/lib/match-scoring";

export interface SportGroupDef {
  group: "A" | "B";
  label: string;
  teams: string[];
}

export const SPORT_GROUPS: Record<DivisionScope, Record<string, SportGroupDef[]>> = {
  boys: {
    CRICKET: [
      {
        group: "A",
        label: "Group A",
        teams: [
          "Bhavnagar Warriors",
          "Victorious Vadodara",
          "Ahmedabad Attackers",
          "Valorious VVN",
        ],
      },
      {
        group: "B",
        label: "Group B",
        teams: ["Andheri Aces", "Sandhurst Strikers", "Spirit of Pune"],
      },
    ],
    FOOTBALL: [
      {
        group: "A",
        label: "Group A",
        teams: [
          "Spirit of Pune",
          "Valorious VVN",
          "Andheri Aces",
          "Bhavnagar Warriors",
        ],
      },
      {
        group: "B",
        label: "Group B",
        teams: [
          "Ahmedabad Attackers",
          "Sandhurst Strikers",
          "Victorious Vadodara",
        ],
      },
    ],
    "PICKLE BALL": [
      {
        group: "A",
        label: "Group A",
        teams: [
          "Victorious Vadodara",
          "Spirit of Pune",
          "Sandhurst Strikers",
          "Valorious VVN",
        ],
      },
      {
        group: "B",
        label: "Group B",
        teams: ["Bhavnagar Warriors", "Ahmedabad Attackers", "Andheri Aces"],
      },
    ],
    CARROM: [
      {
        group: "A",
        label: "Group A",
        teams: [
          "Sandhurst Strikers",
          "Ahmedabad Attackers",
          "Victorious Vadodara",
          "Spirit of Pune",
        ],
      },
      {
        group: "B",
        label: "Group B",
        teams: ["Bhavnagar Warriors", "Valorious VVN", "Andheri Aces"],
      },
    ],
    CHESS: [
      {
        group: "A",
        label: "Group A",
        teams: [
          "Valorious VVN",
          "Spirit of Pune",
          "Bhavnagar Warriors",
          "Andheri Aces",
        ],
      },
      {
        group: "B",
        label: "Group B",
        teams: [
          "Victorious Vadodara",
          "Sandhurst Strikers",
          "Ahmedabad Attackers",
        ],
      },
    ],
    VOLLEYBALL: [
      {
        group: "A",
        label: "Group A",
        teams: [
          "Victorious Vadodara",
          "Spirit of Pune",
          "Sandhurst Strikers",
          "Ahmedabad Attackers",
        ],
      },
      {
        group: "B",
        label: "Group B",
        teams: ["Bhavnagar Warriors", "Andheri Aces", "Valorious VVN"],
      },
    ],
    BADMINTON: [
      {
        group: "A",
        label: "Group A",
        teams: [
          "Valorious VVN",
          "Spirit of Pune",
          "Sandhurst Strikers",
          "Victorious Vadodara",
        ],
      },
      {
        group: "B",
        label: "Group B",
        teams: ["Andheri Aces", "Ahmedabad Attackers", "Bhavnagar Warriors"],
      },
    ],
    "TABLE TENNIS": [
      {
        group: "A",
        label: "Group A",
        teams: [
          "Ahmedabad Attackers",
          "Valorious VVN",
          "Bhavnagar Warriors",
          "Victorious Vadodara",
        ],
      },
      {
        group: "B",
        label: "Group B",
        teams: ["Andheri Aces", "Spirit of Pune", "Sandhurst Strikers"],
      },
    ],
  },
  girls: {
    CRICKET: [
      {
        group: "A",
        label: "Group A",
        teams: ["Victorious Vadodara", "Spirit of Pune", "Surtified Rebels"],
      },
      {
        group: "B",
        label: "Group B",
        teams: ["Ahmedabad Attackers", "Valorious VVN"],
      },
    ],
    "TUG OF WAR": [
      {
        group: "A",
        label: "Group A",
        teams: ["Valorious VVN", "Victorious Vadodara", "Ahmedabad Attackers"],
      },
      {
        group: "B",
        label: "Group B",
        teams: ["Surtified Rebels", "Spirit of Pune"],
      },
    ],
    "PICKLE BALL": [
      {
        group: "A",
        label: "Group A",
        teams: ["Spirit of Pune", "Ahmedabad Attackers", "Surtified Rebels"],
      },
      {
        group: "B",
        label: "Group B",
        teams: ["Victorious Vadodara", "Valorious VVN"],
      },
    ],
    CARROM: [
      {
        group: "A",
        label: "Group A",
        teams: ["Surtified Rebels", "Valorious VVN", "Ahmedabad Attackers"],
      },
      {
        group: "B",
        label: "Group B",
        teams: ["Spirit of Pune", "Victorious Vadodara"],
      },
    ],
    CHESS: [
      {
        group: "A",
        label: "Group A",
        teams: ["Ahmedabad Attackers", "Surtified Rebels", "Valorious VVN"],
      },
      {
        group: "B",
        label: "Group B",
        teams: ["Victorious Vadodara", "Spirit of Pune"],
      },
    ],
    "KHO-KHO": [
      {
        group: "A",
        label: "Group A",
        teams: ["Spirit of Pune", "Ahmedabad Attackers", "Surtified Rebels"],
      },
      {
        group: "B",
        label: "Group B",
        teams: ["Victorious Vadodara", "Valorious VVN"],
      },
    ],
    "THROW BALL": [
      {
        group: "A",
        label: "Group A",
        teams: ["Surtified Rebels", "Spirit of Pune", "Valorious VVN"],
      },
      {
        group: "B",
        label: "Group B",
        teams: ["Ahmedabad Attackers", "Victorious Vadodara"],
      },
    ],
    BADMINTON: [
      {
        group: "A",
        label: "Group A",
        teams: ["Victorious Vadodara", "Spirit of Pune", "Valorious VVN"],
      },
      {
        group: "B",
        label: "Group B",
        teams: ["Ahmedabad Attackers", "Surtified Rebels"],
      },
    ],
    "TABLE TENNIS": [
      {
        group: "A",
        label: "Group A",
        teams: ["Surtified Rebels", "Spirit of Pune", "Victorious Vadodara"],
      },
      {
        group: "B",
        label: "Group B",
        teams: ["Valorious VVN", "Ahmedabad Attackers"],
      },
    ],
  },
};

export interface SportStandingsRow {
  team: string;
  played: number;
  won: number;
  lost: number;
  drawn: number;
  points: number;
  scored: number;
  conceded: number;
  diff: number;
  form: Array<"W" | "L" | "D">;
}

export interface SportFixtureItem {
  matchNo: string;
  day: string;
  date: string;
  time: string;
  venue?: string;
  label: string;
  team1Name?: string;
  team2Name?: string;
  matchSlug?: string;
  matchState: string;
  team1ScoreText?: string;
  team2ScoreText?: string;
  summaryNote?: string;
}

export interface SportStandingsHubData {
  division: DivisionScope;
  sportName: string;
  sportSlug: string;
  metricLabel: string;
  hasLiveScoring: boolean;
  allSports: Array<{ name: string; slug: string }>;
  groups: Array<{
    group: "A" | "B";
    label: string;
    rows: SportStandingsRow[];
  }>;
  fixtures: SportFixtureItem[];
}

function stripGroupTag(name: string): string {
  return name.replace(/\s*\([AB]\)\s*$/i, "").trim();
}

function getMetricLabel(sportName: string): string {
  switch (sportName) {
    case "FOOTBALL":
      return "GF / GA (GD)";
    case "CHESS":
      return "Boards + / -";
    case "TUG OF WAR":
    case "THROW BALL":
    case "TABLE TENNIS":
    case "BADMINTON":
    case "VOLLEYBALL":
      return "Sets + / -";
    case "PICKLE BALL":
    case "CARROM":
      return "Rnds + / -";
    default:
      return "Pts + / -";
  }
}

const LIVE_SCORED_SPORTS = new Set([
  "CRICKET",
  "CHESS",
  "TUG OF WAR",
  "CARROM",
  "FOOTBALL",
  "PICKLE BALL",
  "THROW BALL",
  "TABLE TENNIS",
  "BADMINTON",
  "VOLLEYBALL",
  "KHO-KHO",
]);

export function extractMatchOutcome(
  sportName: string,
  savedDoc: Record<string, unknown> | undefined
): {
  matchState: string;
  t1Text?: string;
  t2Text?: string;
  t1Val: number;
  t2Val: number;
  winner?: "team1" | "team2" | "draw";
  summaryNote?: string;
} {
  if (!savedDoc) {
    return { matchState: "upcoming", t1Val: 0, t2Val: 0 };
  }

  if (sportName === "PICKLE BALL" && savedDoc.pickleball) {
    const pb = savedDoc.pickleball as PickleballScoreData;
    const totals = computePickleballTotals(pb.rounds ?? []);
    const winner =
      pb.matchState === "completed"
        ? totals.team1Rounds > totals.team2Rounds
          ? "team1"
          : totals.team2Rounds > totals.team1Rounds
          ? "team2"
          : totals.team1Games > totals.team2Games
          ? "team1"
          : totals.team2Games > totals.team1Games
          ? "team2"
          : "draw"
        : undefined;
    return {
      matchState: pb.matchState,
      t1Text: `${totals.team1Rounds} Rnds (${totals.team1Points} pts)`,
      t2Text: `${totals.team2Rounds} Rnds (${totals.team2Points} pts)`,
      t1Val: totals.team1Rounds,
      t2Val: totals.team2Rounds,
      winner,
      summaryNote: pb.summaryNote,
    };
  }

  if (sportName === "CARROM" && savedDoc.carrom) {
    const c = savedDoc.carrom as CarromScoreData;
    const totals = computeCarromTotals(c.rounds ?? []);
    const winner =
      c.matchState === "completed"
        ? totals.team1Rounds > totals.team2Rounds
          ? "team1"
          : totals.team2Rounds > totals.team1Rounds
          ? "team2"
          : "draw"
        : undefined;
    return {
      matchState: c.matchState,
      t1Text: `${totals.team1Rounds} Rnds`,
      t2Text: `${totals.team2Rounds} Rnds`,
      t1Val: totals.team1Rounds,
      t2Val: totals.team2Rounds,
      winner,
      summaryNote: c.summaryNote,
    };
  }

  if (sportName === "CHESS" && savedDoc.chess) {
    const ch = savedDoc.chess as ChessScoreData;
    const totals = computeChessTotals(ch.boards ?? []);
    const winner =
      ch.matchState === "completed"
        ? totals.team1Points > totals.team2Points
          ? "team1"
          : totals.team2Points > totals.team1Points
          ? "team2"
          : "draw"
        : undefined;
    return {
      matchState: ch.matchState,
      t1Text: `${totals.team1Points} Pts`,
      t2Text: `${totals.team2Points} Pts`,
      t1Val: totals.team1Points,
      t2Val: totals.team2Points,
      winner,
      summaryNote: ch.summaryNote,
    };
  }

  if (sportName === "TUG OF WAR" && savedDoc.tugOfWar) {
    const tw = savedDoc.tugOfWar as TugOfWarScoreData;
    const totals = computeTugOfWarTotals(tw.sets ?? []);
    const winner =
      tw.matchState === "completed"
        ? totals.team1Sets > totals.team2Sets
          ? "team1"
          : totals.team2Sets > totals.team1Sets
          ? "team2"
          : "draw"
        : undefined;
    return {
      matchState: tw.matchState,
      t1Text: `${totals.team1Sets} Sets`,
      t2Text: `${totals.team2Sets} Sets`,
      t1Val: totals.team1Sets,
      t2Val: totals.team2Sets,
      winner,
      summaryNote: tw.summaryNote,
    };
  }

  if (sportName === "THROW BALL" && savedDoc.throwball) {
    const tb = savedDoc.throwball as ThrowballScoreData;
    const totals = computeThrowballTotals(tb.sets ?? []);
    const winner =
      tb.matchState === "completed"
        ? totals.team1Sets > totals.team2Sets
          ? "team1"
          : totals.team2Sets > totals.team1Sets
          ? "team2"
          : "draw"
        : undefined;
    return {
      matchState: tb.matchState,
      t1Text: `${totals.team1Sets} Sets (${totals.team1Points} pts)`,
      t2Text: `${totals.team2Sets} Sets (${totals.team2Points} pts)`,
      t1Val: totals.team1Sets,
      t2Val: totals.team2Sets,
      winner,
      summaryNote: tb.summaryNote,
    };
  }

  if ((sportName === "TABLE TENNIS" || sportName === "BADMINTON") && (savedDoc.tableTennis || savedDoc.badminton)) {
    const rk = (sportName === "TABLE TENNIS" ? savedDoc.tableTennis : savedDoc.badminton) as RacketScoreData | undefined;
    if (rk) {
      if (sportName === "TABLE TENNIS" && (rk.sets?.length ?? 0) >= 9) {
        const ttTotals = computeTableTennisTotals(rk.sets);
        const winner =
          rk.matchState === "completed"
            ? ttTotals.team1Games > ttTotals.team2Games
              ? "team1"
              : ttTotals.team2Games > ttTotals.team1Games
              ? "team2"
              : "draw"
            : undefined;
        return {
          matchState: rk.matchState,
          t1Text: `${ttTotals.team1Games} games`,
          t2Text: `${ttTotals.team2Games} games`,
          winner,
          t1Val: ttTotals.team1Games,
          t2Val: ttTotals.team2Games,
          summaryNote: rk.summaryNote,
        };
      }
      const totals = computeRacketTotals(rk.sets ?? []);
      const winner =
        rk.matchState === "completed"
          ? totals.team1Sets > totals.team2Sets
            ? "team1"
            : totals.team2Sets > totals.team1Sets
            ? "team2"
            : "draw"
          : undefined;
      return {
        matchState: rk.matchState,
        t1Text: `${totals.team1Sets} Sets (${totals.team1Points} pts)`,
        t2Text: `${totals.team2Sets} Sets (${totals.team2Points} pts)`,
        t1Val: totals.team1Sets,
        t2Val: totals.team2Sets,
        winner,
        summaryNote: rk.summaryNote,
      };
    }
  }

  if (sportName === "FOOTBALL" && savedDoc.football) {
    const fb = savedDoc.football as FootballScoreData;
    const g1 = (fb.team1Half1 ?? 0) + (fb.team1Half2 ?? 0);
    const g2 = (fb.team2Half1 ?? 0) + (fb.team2Half2 ?? 0);
    let winner: "team1" | "team2" | "draw" | undefined;
    if (fb.matchState === "completed") {
      if (g1 > g2) winner = "team1";
      else if (g2 > g1) winner = "team2";
      else if (fb.penaltiesActive) {
        if ((fb.team1Penalties ?? 0) > (fb.team2Penalties ?? 0)) winner = "team1";
        else if ((fb.team2Penalties ?? 0) > (fb.team1Penalties ?? 0)) winner = "team2";
        else winner = "draw";
      } else {
        winner = "draw";
      }
    }
    return {
      matchState: fb.matchState,
      t1Text: `${g1}`,
      t2Text: `${g2}`,
      t1Val: g1,
      t2Val: g2,
      winner,
      summaryNote: fb.summaryNote,
    };
  }

  if (sportName === "VOLLEYBALL" && savedDoc.volleyball) {
    const vb = savedDoc.volleyball as VolleyballScoreData;
    const totals = computeVolleyballTotals(vb.sets ?? []);
    const winner =
      vb.matchState === "completed"
        ? totals.team1Sets > totals.team2Sets
          ? "team1"
          : totals.team2Sets > totals.team1Sets
          ? "team2"
          : "draw"
        : undefined;
    return {
      matchState: vb.matchState,
      t1Text: `${totals.team1Sets} Sets (${totals.team1Points} pts)`,
      t2Text: `${totals.team2Sets} Sets (${totals.team2Points} pts)`,
      t1Val: totals.team1Sets,
      t2Val: totals.team2Sets,
      winner,
      summaryNote: vb.summaryNote,
    };
  }

  if ((sportName === "KHO-KHO" || sportName === "KHO KHO") && savedDoc.khoKho) {
    const kk = savedDoc.khoKho as KhoKhoScoreData;
    const totals = computeKhoKhoTotals(kk.turns ?? []);
    const winner =
      kk.matchState === "completed"
        ? kk.winnerSide ??
          (totals.team1Points > totals.team2Points
            ? "team1"
            : totals.team2Points > totals.team1Points
            ? "team2"
            : "draw")
        : undefined;
    return {
      matchState: kk.matchState,
      t1Text: `${totals.team1Points} Pts`,
      t2Text: `${totals.team2Points} Pts`,
      t1Val: totals.team1Points,
      t2Val: totals.team2Points,
      winner: winner === "tie" ? "draw" : winner,
      summaryNote: kk.summaryNote,
    };
  }

  return { matchState: "upcoming", t1Val: 0, t2Val: 0 };
}

export async function getSportStandingsHub(
  division: DivisionScope,
  sportSlug: string
): Promise<SportStandingsHubData | null> {
  const divisionGroups = SPORT_GROUPS[division];
  const allSportNames = Object.keys(divisionGroups);
  const targetSlug = slugifyPart(sportSlug);
  const sportName = allSportNames.find((s) => slugifyPart(s) === targetSlug);
  if (!sportName) return null;

  const groupDefs = divisionGroups[sportName];

  const [schedule, savedDocs] = await Promise.all([
    getLiveSchedule(division),
    (async () => {
      try {
        const col = await matchScores();
        return await col.find({ division, sport: sportName }).toArray();
      } catch {
        return [];
      }
    })(),
  ]);

  const savedBySlug = new Map<string, Record<string, unknown>>();
  for (const doc of savedDocs) {
    if (typeof doc.matchSlug === "string") {
      savedBySlug.set(doc.matchSlug, doc as Record<string, unknown>);
    }
  }

  const standings = new Map<string, SportStandingsRow>();
  for (const g of groupDefs) {
    for (const team of g.teams) {
      standings.set(team, {
        team,
        played: 0,
        won: 0,
        lost: 0,
        drawn: 0,
        points: 0,
        scored: 0,
        conceded: 0,
        diff: 0,
        form: [],
      });
    }
  }

  const fixtures: SportFixtureItem[] = [];

  for (const day of schedule.days) {
    for (const sp of day.sports) {
      if (sp.name.trim().toUpperCase() !== sportName) continue;
      for (const m of sp.matches) {
        for (const p of m.pairings) {
          const parsed = parseVsTeams(p.label);
          if (!parsed) {
            fixtures.push({
              matchNo: m.no,
              day: day.day,
              date: day.date,
              time: m.time,
              venue: m.venue,
              label: p.label,
              matchState: "upcoming",
            });
            continue;
          }

          const team1 = stripGroupTag(parsed.team1);
          const team2 = stripGroupTag(parsed.team2);
          const matchSlug = buildMatchSlug(parsed.team1, parsed.team2, m.no);
          const saved = savedBySlug.get(matchSlug);
          const outcome = extractMatchOutcome(sportName, saved);

          const isKnockout =
            day.day.trim().toUpperCase() === "DAY 3" ||
            /semi|final/i.test(p.label) ||
            /semi|final/i.test(m.no);

          fixtures.push({
            matchNo: m.no,
            day: day.day,
            date: day.date,
            time: m.time,
            venue: m.venue,
            label: `${team1} VS ${team2}`,
            team1Name: team1,
            team2Name: team2,
            matchSlug,
            matchState: outcome.matchState,
            team1ScoreText: outcome.t1Text,
            team2ScoreText: outcome.t2Text,
            summaryNote: outcome.summaryNote,
          });

          if (isKnockout || outcome.matchState !== "completed" || !outcome.winner) {
            continue;
          }

          const row1 = standings.get(team1);
          const row2 = standings.get(team2);
          if (!row1 || !row2) continue;

          row1.played += 1;
          row2.played += 1;
          row1.scored += outcome.t1Val;
          row1.conceded += outcome.t2Val;
          row1.diff = Number((row1.scored - row1.conceded).toFixed(2));
          row2.scored += outcome.t2Val;
          row2.conceded += outcome.t1Val;
          row2.diff = Number((row2.scored - row2.conceded).toFixed(2));

          if (outcome.winner === "team1") {
            row1.won += 1;
            row1.points += 2;
            row1.form.push("W");
            row2.lost += 1;
            row2.form.push("L");
          } else if (outcome.winner === "team2") {
            row2.won += 1;
            row2.points += 2;
            row2.form.push("W");
            row1.lost += 1;
            row1.form.push("L");
          } else {
            row1.drawn += 1;
            row2.drawn += 1;
            row1.points += 1;
            row2.points += 1;
            row1.form.push("D");
            row2.form.push("D");
          }
        }
      }
    }
  }

  const groups = groupDefs.map((g) => {
    const rows = g.teams
      .map((t) => standings.get(t)!)
      .sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        if (b.diff !== a.diff) return b.diff - a.diff;
        if (b.scored !== a.scored) return b.scored - a.scored;
        return a.team.localeCompare(b.team);
      });
    return { group: g.group, label: g.label, rows };
  });

  return {
    division,
    sportName,
    sportSlug: slugifyPart(sportName),
    metricLabel: getMetricLabel(sportName),
    hasLiveScoring: LIVE_SCORED_SPORTS.has(sportName),
    allSports: allSportNames.map((name) => ({ name, slug: slugifyPart(name) })),
    groups,
    fixtures,
  };
}
