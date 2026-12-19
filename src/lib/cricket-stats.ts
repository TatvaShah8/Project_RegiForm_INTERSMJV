import type { DivisionScope } from "@/lib/admin-access";
import { matchScores } from "@/lib/mongodb";
import { getLiveSchedule } from "@/lib/schedule-server";
import {
  buildMatchSlug,
  formatBallsToOvers,
  parseVsTeams,
  type CricketInningsDetails,
  type CricketScoreData,
} from "@/lib/match-scoring";

export interface CricketGroupDefinition {
  id: "A" | "B";
  name: string;
  teams: string[];
}

/**
 * Boys groups derived from the league fixture pairings in BOYS_SCHEDULE;
 * Girls groups per tournament organizers (Group A: Vadodara, Surat, Pune; Group B: Ahmedabad, VVN).
 */
export const CRICKET_GROUPS: Record<DivisionScope, CricketGroupDefinition[]> = {
  boys: [
    {
      id: "A",
      name: "Group A",
      teams: [
        "Bhavnagar Warriors",
        "Victorious Vadodara",
        "Ahmedabad Attackers",
        "Valorious VVN",
      ],
    },
    {
      id: "B",
      name: "Group B",
      teams: ["Andheri Aces", "Sandhurst Strikers", "Spirit of Pune"],
    },
  ],
  girls: [
    {
      id: "A",
      name: "Group A",
      teams: ["Victorious Vadodara", "Surtified Rebels", "Spirit of Pune"],
    },
    {
      id: "B",
      name: "Group B",
      teams: ["Ahmedabad Attackers", "Valorious VVN"],
    },
  ],
};

export interface PointsTableRow {
  team: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
  noResult: number;
  points: number;
  runsFor: number;
  oversFaced: number;
  runsAgainst: number;
  oversBowled: number;
  nrr: number;
  form: Array<"W" | "L" | "T" | "NR">;
}

export interface BatterLeaderboardRow {
  name: string;
  team: string;
  matches: number;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  highScore: number;
}

export interface BowlerLeaderboardRow {
  name: string;
  team: string;
  matches: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runsConceded: number;
  economy: number;
}

export interface CricketFixtureCard {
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

export interface CricketTournamentHubData {
  division: DivisionScope;
  groups: Array<{
    id: "A" | "B";
    name: string;
    rows: PointsTableRow[];
  }>;
  orangeCap: BatterLeaderboardRow[];
  purpleCap: BowlerLeaderboardRow[];
  mostSixes: BatterLeaderboardRow[];
  mostFours: BatterLeaderboardRow[];
  fixtures: CricketFixtureCard[];
}

function nrrOversForInnings(
  inn: CricketInningsDetails,
  totalOvers: number,
  maxWickets: number
): number {
  if (inn.wickets >= maxWickets) {
    return totalOvers;
  }
  return inn.legalBalls / 6;
}

function determineWinnerSide(
  cricket: CricketScoreData
): "team1" | "team2" | "tie" | "no_result" {
  if (cricket.winnerSide) return cricket.winnerSide;
  const t1Runs = cricket.innings1
    ? cricket.innings1.battingTeam === "team1"
      ? cricket.innings1.runs
      : (cricket.innings2?.runs ?? cricket.team1?.runs ?? 0)
    : (cricket.team1?.runs ?? 0);
  const t2Runs = cricket.innings1
    ? cricket.innings1.battingTeam === "team2"
      ? cricket.innings1.runs
      : (cricket.innings2?.runs ?? cricket.team2?.runs ?? 0)
    : (cricket.team2?.runs ?? 0);

  if (t1Runs > t2Runs) return "team1";
  if (t2Runs > t1Runs) return "team2";
  if (cricket.superOver?.active) {
    if (cricket.superOver.team1Runs > cricket.superOver.team2Runs) return "team1";
    if (cricket.superOver.team2Runs > cricket.superOver.team1Runs) return "team2";
  }
  return "tie";
}

function stripGroupTag(name: string): string {
  return name.replace(/\s*\([AB]\)\s*$/i, "").trim();
}

export async function getCricketTournamentHub(
  division: DivisionScope
): Promise<CricketTournamentHubData> {
  const [schedule, savedDocs] = await Promise.all([
    getLiveSchedule(division),
    (async () => {
      try {
        const col = await matchScores();
        return await col
          .find({ division, sport: "CRICKET" })
          .toArray();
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

  const maxWickets = division === "boys" ? 10 : 8;
  const defaultOvers = division === "boys" ? 10 : 8;

  // Initialize standings map
  const standings = new Map<string, PointsTableRow>();
  for (const g of CRICKET_GROUPS[division]) {
    for (const team of g.teams) {
      standings.set(team, {
        team,
        played: 0,
        won: 0,
        lost: 0,
        tied: 0,
        noResult: 0,
        points: 0,
        runsFor: 0,
        oversFaced: 0,
        runsAgainst: 0,
        oversBowled: 0,
        nrr: 0,
        form: [],
      });
    }
  }

  const batterMap = new Map<string, BatterLeaderboardRow>();
  const bowlerMap = new Map<string, BowlerLeaderboardRow>();
  const fixtures: CricketFixtureCard[] = [];

  for (const day of schedule.days) {
    for (const sport of day.sports) {
      if (sport.name.trim().toUpperCase() !== "CRICKET") continue;
      for (const m of sport.matches) {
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
          const cricket = saved?.cricket as CricketScoreData | undefined;

          const upperDay = day.day.trim().toUpperCase();
          const isKnockout =
            upperDay === "DAY 3" ||
            cricket?.stage === "semi_final" ||
            cricket?.stage === "final" ||
            Boolean(cricket?.isFinal) ||
            /semi|final/i.test(p.label);

          const t1Text = cricket?.team1
            ? cricket.team1.yetToBat
              ? "Yet to bat"
              : `${cricket.team1.runs}/${cricket.team1.wickets} (${cricket.team1.overs})`
            : undefined;
          const t2Text = cricket?.team2
            ? cricket.team2.yetToBat
              ? "Yet to bat"
              : `${cricket.team2.runs}/${cricket.team2.wickets} (${cricket.team2.overs})`
            : undefined;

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
            matchState: cricket?.matchState ?? "upcoming",
            team1ScoreText: t1Text,
            team2ScoreText: t2Text,
            summaryNote: cricket?.summaryNote,
          });

          if (!cricket) continue;

          // Aggregate player stats from innings1 & innings2
          const inningsList = [cricket.innings1, cricket.innings2].filter(
            (x): x is CricketInningsDetails => Boolean(x)
          );
          for (const inn of inningsList) {
            const batTeamName = inn.battingTeam === "team1" ? team1 : team2;
            const bowlTeamName = inn.battingTeam === "team1" ? team2 : team1;

            for (const b of inn.batters ?? []) {
              if (b.balls === 0 && b.runs === 0 && !b.isOut) continue;
              const bKey = `${batTeamName}|${b.name}`;
              const prev = batterMap.get(bKey);
              if (prev) {
                prev.matches += 1;
                prev.runs += b.runs;
                prev.balls += b.balls;
                prev.fours += b.fours;
                prev.sixes += b.sixes;
                prev.highScore = Math.max(prev.highScore, b.runs);
                prev.strikeRate =
                  prev.balls > 0 ? Number(((prev.runs / prev.balls) * 100).toFixed(1)) : 0;
              } else {
                batterMap.set(bKey, {
                  name: b.name,
                  team: batTeamName,
                  matches: 1,
                  runs: b.runs,
                  balls: b.balls,
                  fours: b.fours,
                  sixes: b.sixes,
                  highScore: b.runs,
                  strikeRate:
                    b.balls > 0 ? Number(((b.runs / b.balls) * 100).toFixed(1)) : 0,
                });
              }
            }

            for (const bw of inn.bowlers ?? []) {
              if (bw.legalBalls === 0 && bw.wides === 0 && bw.noBalls === 0) continue;
              const bwKey = `${bowlTeamName}|${bw.name}`;
              const prev = bowlerMap.get(bwKey);
              if (prev) {
                prev.matches += 1;
                prev.wickets += bw.wickets;
                prev.legalBalls += bw.legalBalls;
                prev.runsConceded += bw.runsConceded;
                prev.overs = formatBallsToOvers(prev.legalBalls);
                prev.economy =
                  prev.legalBalls > 0
                    ? Number((prev.runsConceded / (prev.legalBalls / 6)).toFixed(2))
                    : 0;
              } else {
                bowlerMap.set(bwKey, {
                  name: bw.name,
                  team: bowlTeamName,
                  matches: 1,
                  wickets: bw.wickets,
                  legalBalls: bw.legalBalls,
                  overs: formatBallsToOvers(bw.legalBalls),
                  runsConceded: bw.runsConceded,
                  economy:
                    bw.legalBalls > 0
                      ? Number((bw.runsConceded / (bw.legalBalls / 6)).toFixed(2))
                      : 0,
                });
              }
            }
          }

          // Points table updates only for completed League matches
          if (isKnockout || cricket.matchState !== "completed") continue;

          const row1 = standings.get(team1);
          const row2 = standings.get(team2);
          if (!row1 || !row2) continue;

          const winner = determineWinnerSide(cricket);
          row1.played += 1;
          row2.played += 1;

          if (winner === "team1") {
            row1.won += 1;
            row1.points += 2;
            row1.form.push("W");
            row2.lost += 1;
            row2.form.push("L");
          } else if (winner === "team2") {
            row2.won += 1;
            row2.points += 2;
            row2.form.push("W");
            row1.lost += 1;
            row1.form.push("L");
          } else if (winner === "tie") {
            row1.tied += 1;
            row2.tied += 1;
            row1.points += 1;
            row2.points += 1;
            row1.form.push("T");
            row2.form.push("T");
          } else {
            row1.noResult += 1;
            row2.noResult += 1;
            row1.points += 1;
            row2.points += 1;
            row1.form.push("NR");
            row2.form.push("NR");
          }

          // ICC / CricHeroes NRR calculation (main innings only, excluding Super Over)
          const totalOvers = cricket.totalOvers ?? defaultOvers;
          if (winner !== "no_result" && cricket.innings1 && cricket.innings2) {
            const innA = cricket.innings1;
            const innB = cricket.innings2;
            const t1Inn = innA.battingTeam === "team1" ? innA : innB;
            const t2Inn = innA.battingTeam === "team2" ? innA : innB;

            const t1Overs = nrrOversForInnings(t1Inn, totalOvers, maxWickets);
            const t2Overs = nrrOversForInnings(t2Inn, totalOvers, maxWickets);

            row1.runsFor += t1Inn.runs;
            row1.oversFaced += t1Overs;
            row1.runsAgainst += t2Inn.runs;
            row1.oversBowled += t2Overs;

            row2.runsFor += t2Inn.runs;
            row2.oversFaced += t2Overs;
            row2.runsAgainst += t1Inn.runs;
            row2.oversBowled += t1Overs;
          }
        }
      }
    }
  }

  // Finalize NRR and sort groups by Points desc, then NRR desc, then Wins desc
  const groups = CRICKET_GROUPS[division].map((g) => {
    const rows = g.teams.map((t) => {
      const row = standings.get(t)!;
      const forRate = row.oversFaced > 0 ? row.runsFor / row.oversFaced : 0;
      const againstRate = row.oversBowled > 0 ? row.runsAgainst / row.oversBowled : 0;
      row.nrr =
        row.oversFaced > 0 && row.oversBowled > 0
          ? Number((forRate - againstRate).toFixed(3))
          : 0;
      row.form = row.form.slice(-5);
      return row;
    });
    rows.sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.nrr !== a.nrr) return b.nrr - a.nrr;
      return b.won - a.won;
    });
    return { id: g.id, name: g.name, rows };
  });

  const batters = [...batterMap.values()];
  const bowlers = [...bowlerMap.values()];

  return {
    division,
    groups,
    orangeCap: [...batters]
      .sort((a, b) => b.runs - a.runs || b.strikeRate - a.strikeRate)
      .slice(0, 15),
    purpleCap: [...bowlers]
      .sort((a, b) => b.wickets - a.wickets || a.economy - b.economy)
      .slice(0, 15),
    mostSixes: [...batters]
      .filter((b) => b.sixes > 0)
      .sort((a, b) => b.sixes - a.sixes || b.runs - a.runs)
      .slice(0, 10),
    mostFours: [...batters]
      .filter((b) => b.fours > 0)
      .sort((a, b) => b.fours - a.fours || b.runs - a.runs)
      .slice(0, 10),
    fixtures,
  };
}
