import "server-only";
import { randomInt } from "node:crypto";
import { authenticatedUser } from "@/lib/firebase-admin";
import { isRootAdminUser } from "@/lib/admin-root-config";
import { findScoringAllowlistEntry } from "@/lib/scoring-access-config";
import { adminAccess, matchScores, registrations } from "@/lib/mongodb";
import { imageUrls } from "@/lib/supabase";
import { getLiveSchedule } from "@/lib/schedule-server";
import { MATCHES as NEW_UI_MATCHES, DAYS as NEW_UI_DAYS, type SportId as NewUiSportId } from "@/data/new-ui/schedule.js";
import {
  buildDefaultCarromRounds,
  buildDefaultTableTennisSets,
  buildMatchSlug,
  normalizeCarromRounds,
  parseVsTeams,
  slugifyPart,
  teamNameToBranch,
  type CarromScoreData,
  type ChessScoreData,
  type CricketScoreData,
  type FootballScoreData,
  type KhoKhoScoreData,
  type MatchCenterRecord,
  type MatchPlayerEntry,
  type PickleballScoreData,
  type RacketScoreData,
  type ThrowballScoreData,
  type TugOfWarScoreData,
  type VolleyballScoreData,
} from "@/lib/match-scoring";
import type { AdminAccessProfile, DivisionScope } from "@/lib/admin-access";

export interface ScheduleMatchLookup {
  division: DivisionScope;
  sport: string;
  matchSlug: string;
  matchNo: string;
  day: string;
  date: string;
  time: string;
  venue?: string;
  team1Name: string;
  team2Name: string;
}

function defaultCricketScore(): CricketScoreData {
  return {
    matchState: "upcoming",
    totalOvers: 10,
    team1: { runs: 0, wickets: 0, overs: "0", yetToBat: false },
    team2: { runs: 0, wickets: 0, overs: "0", yetToBat: true },
    summaryNote: "",
    liveNote: "",
  };
}

export function defaultChessScore(): ChessScoreData {
  return {
    matchState: "upcoming",
    clockDurationSec: 1200, // 20 minutes
    clockStatus: "idle",
    clockRemainingSec: 1200,
    team1VerifiedPlayers: [],
    team2VerifiedPlayers: [],
    boards: [
      { boardNo: 1, whiteSide: "none", result: "pending" },
      { boardNo: 2, whiteSide: "none", result: "pending" },
      { boardNo: 3, whiteSide: "none", result: "pending" },
    ],
    summaryNote: "",
  };
}

export function defaultTugOfWarScore(): TugOfWarScoreData {
  return {
    matchState: "upcoming",
    team1VerifiedPlayers: [],
    team2VerifiedPlayers: [],
    sets: [
      { setNo: 1, status: "pending", winner: "pending", team1Playing: [], team2Playing: [] },
      { setNo: 2, status: "pending", winner: "pending", team1Playing: [], team2Playing: [] },
      { setNo: 3, status: "pending", winner: "pending", team1Playing: [], team2Playing: [] },
    ],
    summaryNote: "",
  };
}

export function defaultFootballScore(): FootballScoreData {
  return {
    matchState: "upcoming",
    halfDurationSec: 1200,
    currentHalf: 1,
    clockStatus: "idle",
    clockRemainingSec: 1200,
    team1Score: 0,
    team2Score: 0,
    team1Half1: 0,
    team1Half2: 0,
    team2Half1: 0,
    team2Half2: 0,
    events: [],
    penaltiesActive: false,
    penaltyKicks: [],
    team1Penalties: 0,
    team2Penalties: 0,
    team1VerifiedPlayers: [],
    team2VerifiedPlayers: [],
    team1Playing: [],
    team2Playing: [],
    summaryNote: "",
  };
}

export function defaultCarromScore(): CarromScoreData {
  return {
    matchState: "upcoming",
    team1VerifiedPlayers: [],
    team2VerifiedPlayers: [],
    rounds: buildDefaultCarromRounds(),
    summaryNote: "",
  };
}

export function defaultPickleballScore(isFinal = false): PickleballScoreData {
  const gamesPerRound: 1 | 3 = isFinal ? 3 : 1;
  const makeGames = () =>
    Array.from({ length: gamesPerRound }, (_, idx) => ({
      gameNo: (idx + 1) as 1 | 2 | 3,
      team1Points: 0,
      team2Points: 0,
      servingSide: "team1" as const,
      winner: "pending" as const,
    }));

  return {
    matchState: "upcoming",
    isFinal,
    gamesPerRound,
    team1VerifiedPlayers: [],
    team2VerifiedPlayers: [],
    rounds: [
      {
        roundNo: 1,
        format: "Singles",
        status: "pending",
        winner: "pending",
        team1Players: [],
        team2Players: [],
        games: makeGames(),
      },
      {
        roundNo: 2,
        format: "Doubles",
        status: "pending",
        winner: "pending",
        team1Players: [],
        team2Players: [],
        games: makeGames(),
      },
      {
        roundNo: 3,
        format: "Singles",
        status: "pending",
        winner: "pending",
        team1Players: [],
        team2Players: [],
        games: makeGames(),
      },
    ],
    summaryNote: "",
  };
}

export function defaultThrowballScore(): ThrowballScoreData {
  return {
    matchState: "upcoming",
    team1VerifiedPlayers: [],
    team2VerifiedPlayers: [],
    sets: [
      { setNo: 1, status: "pending", team1Points: 0, team2Points: 0, servingSide: "team1", winner: "pending", team1Playing: [], team2Playing: [] },
      { setNo: 2, status: "pending", team1Points: 0, team2Points: 0, servingSide: "team2", winner: "pending", team1Playing: [], team2Playing: [] },
      { setNo: 3, status: "pending", team1Points: 0, team2Points: 0, servingSide: "team1", winner: "pending", team1Playing: [], team2Playing: [] },
    ],
    summaryNote: "",
  };
}

export function defaultRacketScore(isTableTennis = false): RacketScoreData {
  return {
    matchState: "upcoming",
    team1VerifiedPlayers: [],
    team2VerifiedPlayers: [],
    sets: isTableTennis
      ? buildDefaultTableTennisSets()
      : [
          { setNo: 1, format: "Singles", status: "pending", team1Points: 0, team2Points: 0, servingSide: "team1", winner: "pending", team1Players: [], team2Players: [] },
          { setNo: 2, format: "Doubles", status: "pending", team1Points: 0, team2Points: 0, servingSide: "team2", winner: "pending", team1Players: [], team2Players: [] },
          { setNo: 3, format: "Singles", status: "pending", team1Points: 0, team2Points: 0, servingSide: "team1", winner: "pending", team1Players: [], team2Players: [] },
        ],
    summaryNote: "",
  };
}

export function defaultVolleyballScore(isFinal = false): VolleyballScoreData {
  const maxSets: 3 | 5 = isFinal ? 5 : 3;
  const targetPoints: 15 | 25 = 15;
  return {
    matchState: "upcoming",
    isFinal,
    maxSets,
    targetPoints,
    team1VerifiedPlayers: [],
    team2VerifiedPlayers: [],
    sets: Array.from({ length: maxSets }, (_, idx) => ({
      setNo: (idx + 1) as 1 | 2 | 3 | 4 | 5,
      status: "pending",
      team1Points: 0,
      team2Points: 0,
      servingSide: idx % 2 === 0 ? "team1" : "team2",
      team1TimeoutUsed: false,
      team2TimeoutUsed: false,
      winner: "pending",
      team1Playing: [],
      team2Playing: [],
    })),
    summaryNote: "",
  };
}

export function defaultKhoKhoScore(): KhoKhoScoreData {
  return {
    matchState: "upcoming",
    team1VerifiedPlayers: [],
    team2VerifiedPlayers: [],
    team1Playing: [],
    team2Playing: [],
    turns: [
      {
        turnNo: 1,
        chasingTeam: "team1",
        status: "pending",
        points: 0,
        clockStatus: "idle",
        clockDurationSec: 540,
        clockRemainingSec: 540,
      },
      {
        turnNo: 2,
        chasingTeam: "team2",
        status: "pending",
        points: 0,
        clockStatus: "idle",
        clockDurationSec: 540,
        clockRemainingSec: 540,
      },
    ],
    summaryNote: "",
  };
}

export const NEW_UI_SPORT_TO_CANONICAL: Record<NewUiSportId, string> = {
  cricket: "CRICKET",
  football: "FOOTBALL",
  volleyball: "VOLLEYBALL",
  badminton: "BADMINTON",
  tt: "TABLE TENNIS",
  pickleball: "PICKLE BALL",
  carrom: "CARROM",
  chess: "CHESS",
  throwball: "THROW BALL",
  tug: "TUG OF WAR",
  khokho: "KHO-KHO",
};

const NEW_UI_TEAM_TO_CANONICAL: Record<string, string> = {
  vadodara: "Victorious Vadodara",
  ahmedabad: "Aatmiya Ahmedabad",
  vvn: "Valorious VVN",
  pune: "Spirit of Pune",
  bhavnagar: "Rising Bhavnagar",
  andheri: "Active Andheri",
  sandhurst: "Sandhurst Strikers",
  surat: "Sparkling Surat",
};

export function canonicalTeamName(shortName: string): string {
  return NEW_UI_TEAM_TO_CANONICAL[slugifyPart(shortName)] ?? shortName;
}

export async function findScheduleMatchBySlug(
  division: DivisionScope,
  sportSlug: string,
  matchSlug: string,
  suppliedSchedule?: Awaited<ReturnType<typeof getLiveSchedule>>
): Promise<ScheduleMatchLookup | null> {
  const targetSport = slugifyPart(sportSlug);
  const targetMatch = slugifyPart(matchSlug);
  const schedule = suppliedSchedule ?? await getLiveSchedule(division);

  for (const day of schedule.days) {
    for (const sport of day.sports) {
      if (slugifyPart(sport.name) !== targetSport) continue;
      for (const match of sport.matches) {
        for (const pairing of match.pairings) {
          const parsed = parseVsTeams(pairing.label);
          if (!parsed) continue;
          const candidateSlug = buildMatchSlug(
            parsed.team1,
            parsed.team2,
            match.no
          );
          if (candidateSlug === targetMatch) {
            return {
              division,
              sport: sport.name,
              matchSlug: candidateSlug,
              matchNo: match.no,
              day: day.day,
              date: day.date,
              time: match.time,
              venue: match.venue,
              team1Name: parsed.team1,
              team2Name: parsed.team2,
            };
          }
        }
      }
    }
  }

  // Fallback: resolve new-ui schedule.js slugs (e.g. /boys/cricket/bhavnagarvsvadodarab30)
  const uiMatch = NEW_UI_MATCHES.find((m) => {
    if (m.category !== division) return false;
    const canonicalSport = NEW_UI_SPORT_TO_CANONICAL[m.sport] ?? m.sport;
    if (slugifyPart(canonicalSport) !== targetSport) return false;
    return buildMatchSlug(m.a, m.b, m.id) === targetMatch;
  });

  if (uiMatch) {
    const canonicalSport = NEW_UI_SPORT_TO_CANONICAL[uiMatch.sport] ?? uiMatch.sport;
    const team1 = canonicalTeamName(uiMatch.a);
    const team2 = canonicalTeamName(uiMatch.b);
    const t1Key = slugifyPart(team1);
    const t2Key = slugifyPart(team2);

    // Match against canonical schedule.ts pairing so live scores stay 100% in sync with Scorer
    for (const day of schedule.days) {
      for (const sport of day.sports) {
        if (slugifyPart(sport.name) !== targetSport) continue;
        for (const match of sport.matches) {
          for (const pairing of match.pairings) {
            const parsed = parseVsTeams(pairing.label);
            if (!parsed) continue;
            const p1 = slugifyPart(parsed.team1);
            const p2 = slugifyPart(parsed.team2);
            if ((p1 === t1Key && p2 === t2Key) || (p1 === t2Key && p2 === t1Key)) {
              return {
                division,
                sport: sport.name,
                matchSlug: buildMatchSlug(parsed.team1, parsed.team2, match.no),
                matchNo: match.no,
                day: day.day,
                date: day.date,
                time: match.time,
                venue: match.venue,
                team1Name: parsed.team1,
                team2Name: parsed.team2,
              };
            }
          }
        }
      }
    }

    const dayInfo = NEW_UI_DAYS.find((d) => d.id === uiMatch.day);
    return {
      division,
      sport: canonicalSport,
      matchSlug: targetMatch,
      matchNo: uiMatch.id,
      day: dayInfo ? `DAY ${dayInfo.n}` : "DAY 1",
      date: dayInfo ? dayInfo.date.toUpperCase() : "24 DEC",
      time: `${uiMatch.time} – ${uiMatch.end}`,
      venue: uiMatch.venue,
      team1Name: team1,
      team2Name: team2,
    };
  }

  return null;
}

export async function loadRegisteredTeamPlayers(
  teamName: string,
  division: DivisionScope,
  sportName: string
): Promise<MatchPlayerEntry[]> {
  const branch = teamNameToBranch(teamName);
  if (!branch) return [];

  const gender = division === "girls" ? "FEMALE" : "MALE";
  // Match sport name case-insensitively in either outdoor or indoor arrays
  const sportRegex = new RegExp(`^${sportName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");
  const branchRegex = new RegExp(`^${branch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");

  try {
    const col = await registrations();
    const docs = await col
      .find(
        {
          registrationStatus: "completed",
          branch: branchRegex,
          gender,
          $or: [{ outdoor: sportRegex }, { indoor: sportRegex }],
        },
        {
          projection: {
            firstName: 1,
            surname: 1,
            jerseyNumber: 1,
            imagePaths: 1,
          },
        }
      )
      .sort({ jerseyNumber: 1, firstName: 1 })
      .limit(30)
      .toArray();

    const paths = docs.map(doc => doc.imagePaths?.[0]).filter((p): p is string => typeof p === "string" && !!p);
    const urls = await imageUrls(paths, true).catch(() => []);
    const photos = new Map(paths.map((path, i) => [path, urls[i]]));
    return docs.map(doc => {
      const fullName = [doc.firstName, doc.surname]
        .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
        .join(" ");
      return {
        name: fullName || "Player",
        role: "Squad Player",
        jerseyNumber:
          typeof doc.jerseyNumber === "number" ? doc.jerseyNumber : null,
        photoUrl: photos.get(doc.imagePaths?.[0]) || undefined,
      };
    });
  } catch {
    return [];
  }
}

export function buildMatchKey(
  division: DivisionScope,
  sportSlug: string,
  matchSlug: string
): string {
  return `${division}:${slugifyPart(sportSlug)}:${slugifyPart(matchSlug)}`;
}

// Preserve concurrent votes from the database, never from a scorer's stale snapshot.
export function cricketScoreUpdate(fields: Record<string, unknown>, cricket: object) {
  return [
    { $replaceWith: { $mergeObjects: [
      "$$ROOT",
      { $literal: fields },
      {
        createdAt: { $ifNull: ["$createdAt", "$$NOW"] },
        cricket: { $mergeObjects: [{ $literal: cricket }, { poll: "$cricket.poll" }] },
      },
    ] } },
  ];
}

export async function getMatchCenterData(
  division: DivisionScope,
  sportSlug: string,
  matchSlug: string
): Promise<MatchCenterRecord | null> {
  const lookup = await findScheduleMatchBySlug(division, sportSlug, matchSlug);
  if (!lookup) return null;

  const matchKey = buildMatchKey(division, lookup.sport, lookup.matchSlug);
  const col = await matchScores();
  return hydrateMatch(lookup, await col.findOne({ matchKey }));
}

export async function hydrateMatch(
  lookup: ScheduleMatchLookup,
  savedDoc: Record<string, unknown> | null
): Promise<MatchCenterRecord> {
  const { division } = lookup;
  const matchKey = buildMatchKey(division, lookup.sport, lookup.matchSlug);

  const baseCricket = defaultCricketScore();
  const savedCricket =
    savedDoc && typeof savedDoc.cricket === "object" && savedDoc.cricket
      ? (savedDoc.cricket as Partial<CricketScoreData>)
      : {};

  const upperSport = lookup.sport.trim().toUpperCase();
  const isGirlsCricket = division === "girls" && upperSport === "CRICKET";
  const isGirlsCricketFinal =
    isGirlsCricket &&
    (lookup.matchNo.trim() === "6" ||
      lookup.day.trim().toUpperCase() === "DAY 3");

  const isBoysCricket = division === "boys" && upperSport === "CRICKET";
  const upperDay = lookup.day.trim().toUpperCase();
  const trimmedNo = lookup.matchNo.trim();
  const isBoysCricketFinal =
    isBoysCricket && upperDay === "DAY 3" && trimmedNo === "3";
  const isBoysCricketSemi =
    isBoysCricket &&
    upperDay === "DAY 3" &&
    (trimmedNo === "1" || trimmedNo === "2");

  const cricket: CricketScoreData = {
    ...baseCricket,
    ...savedCricket,
    ...(isGirlsCricket
      ? {
          stage: isGirlsCricketFinal ? ("final" as const) : ("league" as const),
          isFinal: isGirlsCricketFinal,
          totalOvers: isGirlsCricketFinal ? 10 : 8,
          maxOversPerBowler: isGirlsCricketFinal ? 4 : 3,
        }
      : isBoysCricket
        ? {
            stage: isBoysCricketFinal
              ? ("final" as const)
              : isBoysCricketSemi
                ? ("semi_final" as const)
                : ("league" as const),
            isFinal: isBoysCricketFinal,
            totalOvers: isBoysCricketFinal ? 15 : isBoysCricketSemi ? 12 : 10,
            maxOversPerBowler: isBoysCricketFinal || isBoysCricketSemi ? 4 : 3,
            powerplayOvers: isBoysCricketFinal ? 5 : isBoysCricketSemi ? 4 : 3,
            bowlingPattern: isBoysCricketFinal
              ? [4, 3, 3, 3, 2]
              : isBoysCricketSemi
                ? [4, 3, 3, 2]
                : [3, 3, 2, 2],
          }
        : {}),
    team1: { ...baseCricket.team1, ...(savedCricket.team1 ?? {}) },
    team2: { ...baseCricket.team2, ...(savedCricket.team2 ?? {}) },
  };

  const [team1Players, team2Players] = upperSport !== "CRICKET" ? [[], []] : await Promise.all([
    cricket.team1Players && cricket.team1Players.length > 0
      ? Promise.resolve(cricket.team1Players)
      : loadRegisteredTeamPlayers(lookup.team1Name, division, lookup.sport),
    cricket.team2Players && cricket.team2Players.length > 0
      ? Promise.resolve(cricket.team2Players)
      : loadRegisteredTeamPlayers(lookup.team2Name, division, lookup.sport),
  ]);

  cricket.team1Players = team1Players;
  cricket.team2Players = team2Players;

  const baseChess = defaultChessScore();
  const savedChess =
    savedDoc && typeof savedDoc.chess === "object" && savedDoc.chess
      ? (savedDoc.chess as Partial<ChessScoreData>)
      : {};
  const chess: ChessScoreData = {
    ...baseChess,
    ...savedChess,
    team1VerifiedPlayers: Array.isArray(savedChess.team1VerifiedPlayers)
      ? savedChess.team1VerifiedPlayers
      : [],
    team2VerifiedPlayers: Array.isArray(savedChess.team2VerifiedPlayers)
      ? savedChess.team2VerifiedPlayers
      : [],
    boards:
      Array.isArray(savedChess.boards) && savedChess.boards.length === 3
        ? savedChess.boards
        : baseChess.boards,
  };

  const baseTugOfWar = defaultTugOfWarScore();
  const savedTug =
    savedDoc && typeof savedDoc.tugOfWar === "object" && savedDoc.tugOfWar
      ? (savedDoc.tugOfWar as Partial<TugOfWarScoreData>)
      : {};
  const tugOfWar: TugOfWarScoreData = {
    ...baseTugOfWar,
    ...savedTug,
    team1VerifiedPlayers: Array.isArray(savedTug.team1VerifiedPlayers)
      ? savedTug.team1VerifiedPlayers
      : [],
    team2VerifiedPlayers: Array.isArray(savedTug.team2VerifiedPlayers)
      ? savedTug.team2VerifiedPlayers
      : [],
    sets:
      Array.isArray(savedTug.sets) && savedTug.sets.length === 3
        ? savedTug.sets
        : baseTugOfWar.sets,
  };

  const baseCarrom = defaultCarromScore();
  const savedCarrom =
    savedDoc && typeof savedDoc.carrom === "object" && savedDoc.carrom
      ? (savedDoc.carrom as Partial<CarromScoreData>)
      : {};
  const carrom: CarromScoreData = {
    ...baseCarrom,
    ...savedCarrom,
    team1VerifiedPlayers: Array.isArray(savedCarrom.team1VerifiedPlayers)
      ? savedCarrom.team1VerifiedPlayers
      : [],
    team2VerifiedPlayers: Array.isArray(savedCarrom.team2VerifiedPlayers)
      ? savedCarrom.team2VerifiedPlayers
      : [],
    rounds: normalizeCarromRounds(savedCarrom.rounds),
  };

  const baseFootball = defaultFootballScore();
  const savedFootball =
    savedDoc && typeof savedDoc.football === "object" && savedDoc.football
      ? (savedDoc.football as Partial<FootballScoreData>)
      : {};
  const football: FootballScoreData = {
    ...baseFootball,
    ...savedFootball,
    events: Array.isArray(savedFootball.events) ? savedFootball.events : [],
    penaltyKicks: Array.isArray(savedFootball.penaltyKicks)
      ? savedFootball.penaltyKicks
      : [],
    team1VerifiedPlayers: Array.isArray(savedFootball.team1VerifiedPlayers)
      ? savedFootball.team1VerifiedPlayers
      : [],
    team2VerifiedPlayers: Array.isArray(savedFootball.team2VerifiedPlayers)
      ? savedFootball.team2VerifiedPlayers
      : [],
    team1Playing: Array.isArray(savedFootball.team1Playing)
      ? savedFootball.team1Playing
      : [],
    team2Playing: Array.isArray(savedFootball.team2Playing)
      ? savedFootball.team2Playing
      : [],
    team1Players,
    team2Players,
  };

  const basePickleball = defaultPickleballScore(
    /final/i.test(lookup.matchNo) || /final/i.test(lookup.day) && !/semi/i.test(lookup.matchNo)
  );
  const savedPickleball =
    savedDoc && typeof savedDoc.pickleball === "object" && savedDoc.pickleball
      ? (savedDoc.pickleball as Partial<PickleballScoreData>)
      : {};
  const pickleball: PickleballScoreData = {
    ...basePickleball,
    ...savedPickleball,
    team1VerifiedPlayers: Array.isArray(savedPickleball.team1VerifiedPlayers)
      ? savedPickleball.team1VerifiedPlayers
      : [],
    team2VerifiedPlayers: Array.isArray(savedPickleball.team2VerifiedPlayers)
      ? savedPickleball.team2VerifiedPlayers
      : [],
    rounds:
      Array.isArray(savedPickleball.rounds) && savedPickleball.rounds.length === 3
        ? savedPickleball.rounds
        : basePickleball.rounds,
  };

  const baseThrowball = defaultThrowballScore();
  const savedThrowball =
    savedDoc && typeof savedDoc.throwball === "object" && savedDoc.throwball
      ? (savedDoc.throwball as Partial<ThrowballScoreData>)
      : {};
  const throwball: ThrowballScoreData = {
    ...baseThrowball,
    ...savedThrowball,
    team1VerifiedPlayers: Array.isArray(savedThrowball.team1VerifiedPlayers)
      ? savedThrowball.team1VerifiedPlayers
      : [],
    team2VerifiedPlayers: Array.isArray(savedThrowball.team2VerifiedPlayers)
      ? savedThrowball.team2VerifiedPlayers
      : [],
    sets:
      Array.isArray(savedThrowball.sets) && savedThrowball.sets.length === 3
        ? savedThrowball.sets
        : baseThrowball.sets,
  };

  const hydrateRacket = (raw: unknown, isTableTennis = false): RacketScoreData => {
    const base = defaultRacketScore(isTableTennis);
    const saved = raw && typeof raw === "object" ? (raw as Partial<RacketScoreData>) : {};
    const validSets = isTableTennis
      ? Array.isArray(saved.sets) && saved.sets.length === 9
      : Array.isArray(saved.sets) && saved.sets.length === 3;
    return {
      ...base,
      ...saved,
      team1VerifiedPlayers: Array.isArray(saved.team1VerifiedPlayers) ? saved.team1VerifiedPlayers : [],
      team2VerifiedPlayers: Array.isArray(saved.team2VerifiedPlayers) ? saved.team2VerifiedPlayers : [],
      sets: validSets ? saved.sets! : base.sets,
    };
  };
  const tableTennis = hydrateRacket(savedDoc?.tableTennis, true);
  const badminton = hydrateRacket(savedDoc?.badminton, false);

  const baseVolleyball = defaultVolleyballScore(
    /final/i.test(lookup.matchNo) && !/semi/i.test(lookup.matchNo)
  );
  const savedVolleyball =
    savedDoc && typeof savedDoc.volleyball === "object" && savedDoc.volleyball
      ? (savedDoc.volleyball as Partial<VolleyballScoreData>)
      : {};
  const volleyball: VolleyballScoreData = {
    ...baseVolleyball,
    ...savedVolleyball,
    targetPoints: 15,
    team1VerifiedPlayers: Array.isArray(savedVolleyball.team1VerifiedPlayers)
      ? savedVolleyball.team1VerifiedPlayers
      : [],
    team2VerifiedPlayers: Array.isArray(savedVolleyball.team2VerifiedPlayers)
      ? savedVolleyball.team2VerifiedPlayers
      : [],
    sets:
      Array.isArray(savedVolleyball.sets) &&
      (savedVolleyball.sets.length === 3 || savedVolleyball.sets.length === 5)
        ? savedVolleyball.sets
        : baseVolleyball.sets,
  };

  const baseKhoKho = defaultKhoKhoScore();
  const savedKhoKho =
    savedDoc && typeof savedDoc.khoKho === "object" && savedDoc.khoKho
      ? (savedDoc.khoKho as Partial<KhoKhoScoreData>)
      : {};
  const khoKho: KhoKhoScoreData = {
    ...baseKhoKho,
    ...savedKhoKho,
    team1VerifiedPlayers: Array.isArray(savedKhoKho.team1VerifiedPlayers)
      ? savedKhoKho.team1VerifiedPlayers
      : [],
    team2VerifiedPlayers: Array.isArray(savedKhoKho.team2VerifiedPlayers)
      ? savedKhoKho.team2VerifiedPlayers
      : [],
    team1Playing: Array.isArray(savedKhoKho.team1Playing)
      ? savedKhoKho.team1Playing
      : [],
    team2Playing: Array.isArray(savedKhoKho.team2Playing)
      ? savedKhoKho.team2Playing
      : [],
    turns:
      Array.isArray(savedKhoKho.turns) && savedKhoKho.turns.length === 2
        ? savedKhoKho.turns
        : baseKhoKho.turns,
  };

  return {
    matchKey,
    division,
    sport: lookup.sport,
    matchSlug: lookup.matchSlug,
    matchNo: lookup.matchNo,
    day: lookup.day,
    date: lookup.date,
    time: lookup.time,
    venue:
      typeof savedDoc?.venue === "string" && savedDoc.venue.trim()
        ? savedDoc.venue
        : lookup.venue,
    team1Name: lookup.team1Name,
    team2Name: lookup.team2Name,
    streamUrl: typeof savedDoc?.streamUrl === "string" ? savedDoc.streamUrl : "",
    cricket,
    cricketRevision: upperSport === "CRICKET" ? Number(savedDoc?.cricketRevision ?? 0) : undefined,
    chess,
    tugOfWar,
    carrom,
    football,
    pickleball,
    throwball,
    tableTennis,
    badminton,
    volleyball,
    khoKho,
    updatedAt:
      savedDoc?.updatedAt instanceof Date
        ? savedDoc.updatedAt.toISOString()
        : undefined,
    updatedBy:
      typeof savedDoc?.updatedBy === "string" ? savedDoc.updatedBy : undefined,
  };
}

export async function hasScoringCoordinatorAccess(user: {
  uid: string;
  email?: string;
}): Promise<boolean> {
  const email = (user.email ?? "").trim().toLowerCase();
  if (isRootAdminUser(user.uid, email)) return true;
  if (findScoringAllowlistEntry(user.uid, email)) return true;
  try {
    const col = await adminAccess();
    const doc = await col.findOne({
      $or: [{ firebaseUid: user.uid }, ...(email ? [{ email }] : [])],
    });
    if (!doc || doc.status !== "active") return false;
    const perms = Array.isArray(doc.permissions) ? doc.permissions : [];
    return perms.includes("manage_scoring");
  } catch {
    return false;
  }
}

export async function authenticatedScorer(
  request: Request
): Promise<AdminAccessProfile> {
  const user = await authenticatedUser(request);
  const email = (user.email ?? "").trim().toLowerCase();

  if (isRootAdminUser(user.uid, email)) {
    return {
      uid: user.uid,
      email,
      name: user.displayName || "Root Super Admin",
      role: "super_admin",
      permissions: ["manage_scoring"],
      scope: { genders: [], sports: [] },
      isRoot: true,
    };
  }

  const configEntry = findScoringAllowlistEntry(user.uid, email);
  if (configEntry) {
    return {
      uid: user.uid,
      email,
      name: configEntry.name || user.displayName || email,
      role: "scorekeeper",
      permissions: ["manage_scoring"],
      scope: {
        genders: configEntry.genders ?? [],
        sports: (configEntry.sports ?? []).map((s) => s.trim().toUpperCase()),
      },
      isRoot: false,
    };
  }

  const col = await adminAccess();
  const doc = await col.findOne({
    $or: [{ firebaseUid: user.uid }, ...(email ? [{ email }] : [])],
  });
  if (!doc || doc.status !== "active") throw new Error("FORBIDDEN");
  const perms = Array.isArray(doc.permissions) ? doc.permissions : [];
  if (!perms.includes("manage_scoring")) throw new Error("FORBIDDEN");

  const rawScope = (doc.scope && typeof doc.scope === "object"
    ? doc.scope
    : {}) as { genders?: DivisionScope[]; sports?: string[] };
  return {
    uid: user.uid,
    email,
    name:
      (typeof doc.name === "string" && doc.name.trim()) ||
      user.displayName ||
      email,
    role: "scorekeeper",
    permissions: ["manage_scoring"],
    scope: {
      genders: Array.isArray(rawScope.genders) ? rawScope.genders : [],
      sports: Array.isArray(rawScope.sports) ? rawScope.sports : [],
    },
    isRoot: false,
  };
}

export async function getMatchAccessCode(
  matchKey: string
): Promise<{ code: string | null; generatedAt?: string; generatedBy?: string }> {
  const col = await matchScores();
  const doc = await col.findOne(
    { matchKey },
    { projection: { accessCode: 1, accessCodeAt: 1, accessCodeBy: 1 } }
  );
  return {
    code: typeof doc?.accessCode === "string" ? doc.accessCode : null,
    generatedAt:
      doc?.accessCodeAt instanceof Date
        ? doc.accessCodeAt.toISOString()
        : undefined,
    generatedBy:
      typeof doc?.accessCodeBy === "string" ? doc.accessCodeBy : undefined,
  };
}

export async function generateMatchAccessCode(
  division: DivisionScope,
  sport: string,
  matchSlug: string,
  actorEmail: string
): Promise<{ code: string; generatedAt: string; generatedBy: string }> {
  const matchKey = buildMatchKey(division, sport, matchSlug);
  const code = String(randomInt(100000, 1000000));
  const now = new Date();
  const col = await matchScores();
  await col.updateOne(
    { matchKey },
    {
      $set: {
        matchKey,
        division,
        sport,
        matchSlug,
        accessCode: code,
        accessCodeAt: now,
        accessCodeBy: actorEmail,
        updatedAt: now,
      },
      $setOnInsert: { createdAt: now },
    },
    { upsert: true }
  );
  return {
    code,
    generatedAt: now.toISOString(),
    generatedBy: actorEmail,
  };
}

export async function verifyMatchAccessCode(
  matchKey: string,
  code: string
): Promise<boolean> {
  const clean = code.trim();
  if (!/^\d{6}$/.test(clean)) return false;
  const col = await matchScores();
  const doc = await col.findOne(
    { matchKey },
    { projection: { accessCode: 1 } }
  );
  return typeof doc?.accessCode === "string" && doc.accessCode === clean;
}

export async function verifySportPlayerPass(
  rawPassOrGr: string,
  teamName: string,
  division: DivisionScope,
  sportName: string
): Promise<
  | { ok: true; player: MatchPlayerEntry }
  | { ok: false; error: string }
> {
  const trimmed = rawPassOrGr.trim();
  const passMatch = trimmed.match(/\/pass\/([^/?#]+)/i);
  const passId = (passMatch?.[1] ? decodeURIComponent(passMatch[1]) : trimmed)
    .replace(/^#/, "")
    .trim()
    .toLowerCase();

  const branch = teamNameToBranch(teamName);
  const expectedGender = division === "girls" ? "FEMALE" : "MALE";
  const targetSport = sportName.trim().toUpperCase();

  const col = await registrations();
  const doc = await col.findOne(
    {
      $or: [
        { passNo: `#${passId}` },
        { passNo: passId },
        { grnumber: trimmed.toUpperCase() },
      ],
    },
    {
      projection: {
        firstName: 1,
        surname: 1,
        branch: 1,
        gender: 1,
        registrationStatus: 1,
        indoor: 1,
        outdoor: 1,
        jerseyNumber: 1,
        imagePaths: 1,
      },
    }
  );

  if (!doc) {
    return { ok: false, error: "Pass not found in registrations." };
  }
  if (doc.registrationStatus !== "completed") {
    return { ok: false, error: "Registration is not completed." };
  }
  if (String(doc.gender || "").toUpperCase() !== expectedGender) {
    return {
      ok: false,
      error: `Player is not in the ${division.toUpperCase()} division.`,
    };
  }
  if (
    branch &&
    String(doc.branch || "").trim().toLowerCase() !== branch.toLowerCase()
  ) {
    return {
      ok: false,
      error: `Player belongs to ${doc.branch || "another branch"}, not ${teamName}.`,
    };
  }

  const normalizeSport = (s: string) =>
    s.trim().toUpperCase().replace(/[\s-]+/g, "");
  const normalizedTarget = normalizeSport(targetSport);
  const allSports = [
    ...(Array.isArray(doc.indoor) ? doc.indoor : []),
    ...(Array.isArray(doc.outdoor) ? doc.outdoor : []),
  ].map((s) => normalizeSport(String(s)));

  if (!allSports.includes(normalizedTarget)) {
    return {
      ok: false,
      error: `This participant is NOT registered for ${targetSport}.`,
    };
  }

  const urls = await imageUrls(
    Array.isArray(doc.imagePaths) ? doc.imagePaths.slice(0, 1) : []
  ).catch(() => []);
  const name =
    [doc.firstName, doc.surname]
      .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      .join(" ") || "Player";

  return {
    ok: true,
    player: {
      name,
      role: `Verified ${sportName} Player`,
      jerseyNumber:
        typeof doc.jerseyNumber === "number" ? doc.jerseyNumber : null,
      photoUrl: urls[0] ?? undefined,
    },
  };
}

export interface ScorerPlayerPreview {
  ok: true;
  registeredForSport: boolean;
  sportWarning?: string;
  player: MatchPlayerEntry;
  details: {
    name: string;
    grNo: string;
    passNo: string;
    branch: string;
    gender: string;
    sports: string[];
    photoUrl?: string;
  };
}

export async function lookupSportPlayerPass(
  rawPassOrGr: string,
  teamName: string,
  division: DivisionScope,
  sportName: string
): Promise<ScorerPlayerPreview | { ok: false; error: string }> {
  const trimmed = rawPassOrGr.trim();
  const passMatch = trimmed.match(/\/pass\/([^/?#]+)/i);
  const passId = (passMatch?.[1] ? decodeURIComponent(passMatch[1]) : trimmed)
    .replace(/^#/, "")
    .trim()
    .toLowerCase();

  const branch = teamNameToBranch(teamName);
  const expectedGender = division === "girls" ? "FEMALE" : "MALE";
  const targetSport = sportName.trim().toUpperCase();

  const col = await registrations();
  const doc = await col.findOne(
    {
      $or: [
        { passNo: `#${passId}` },
        { passNo: passId },
        { grnumber: trimmed.toUpperCase() },
      ],
    },
    {
      projection: {
        firstName: 1,
        surname: 1,
        grnumber: 1,
        passNo: 1,
        branch: 1,
        gender: 1,
        registrationStatus: 1,
        indoor: 1,
        outdoor: 1,
        jerseyNumber: 1,
        imagePaths: 1,
      },
    }
  );

  if (!doc) {
    return { ok: false, error: "Pass not found in registrations." };
  }
  if (doc.registrationStatus !== "completed") {
    return { ok: false, error: "Registration is not completed." };
  }

  const normalizeSport = (s: string) =>
    s.trim().toUpperCase().replace(/[\s-]+/g, "");
  const normalizedTarget = normalizeSport(targetSport);
  const rawSports = [
    ...(Array.isArray(doc.outdoor) ? doc.outdoor : []),
    ...(Array.isArray(doc.indoor) ? doc.indoor : []),
  ]
    .map((s) => String(s).trim().toUpperCase())
    .filter(Boolean);
  const normalizedSports = rawSports.map(normalizeSport);

  const urls = await imageUrls(
    Array.isArray(doc.imagePaths) ? doc.imagePaths.slice(0, 1) : []
  ).catch(() => []);
  const name =
    [doc.firstName, doc.surname]
      .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      .join(" ") || "Player";

  let sportWarning: string | undefined;
  if (String(doc.gender || "").toUpperCase() !== expectedGender) {
    sportWarning = `Player is not in the ${division.toUpperCase()} division.`;
  } else if (
    branch &&
    String(doc.branch || "").trim().toLowerCase() !== branch.toLowerCase()
  ) {
    sportWarning = `Player belongs to ${doc.branch || "another branch"}, not ${teamName}.`;
  } else if (!normalizedSports.includes(normalizedTarget)) {
    sportWarning = `This player has not registered for ${targetSport}.`;
  }

  return {
    ok: true,
    registeredForSport: !sportWarning,
    sportWarning,
    player: {
      name,
      role: `Verified ${sportName} Player`,
      jerseyNumber:
        typeof doc.jerseyNumber === "number" ? doc.jerseyNumber : null,
      photoUrl: urls[0] ?? undefined,
    },
    details: {
      name,
      grNo: String(doc.grnumber || "—"),
      passNo: String(doc.passNo || "—"),
      branch: String(doc.branch || "—"),
      gender: String(doc.gender || "—"),
      sports: rawSports,
      photoUrl: urls[0] ?? undefined,
    },
  };
}

export async function verifyChessPlayerPass(
  rawPassOrGr: string,
  teamName: string,
  division: DivisionScope
) {
  return verifySportPlayerPass(rawPassOrGr, teamName, division, "CHESS");
}
