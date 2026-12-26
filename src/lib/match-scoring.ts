import type { DivisionScope } from "@/lib/admin-access";

export type CricketMatchState =
  | "upcoming"
  | "toss"
  | "live"
  | "innings_break"
  | "completed";

export interface TeamInningsScore {
  runs: number;
  wickets: number;
  /** Overs completed as a string like "12.4" or "0" */
  overs: string;
  yetToBat: boolean;
}

export interface MatchPlayerEntry {
  name: string;
  role: string;
  badge?: string; // e.g. "(C)", "(Wk)", "(C & Wk)"
  photoUrl?: string;
  jerseyNumber?: number | null;
}

export interface PlayerOfTheMatch {
  name: string;
  team: string;
  note?: string;
  photoUrl?: string;
}

export interface MatchFanPoll {
  team1Votes: number;
  team2Votes: number;
}

export interface CricketBatterStat {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  isOut: boolean;
  dismissalText?: string;
}

export interface CricketBowlerStat {
  name: string;
  legalBalls: number;
  runsConceded: number;
  wickets: number;
  wides: number;
  noBalls: number;
}

export interface CricketFallOfWicket {
  wicketNo: number;
  runs: number;
  overs: string;
  batterName: string;
}

export interface CricketOverSummary {
  overNo: number;
  bowler: string;
  runs: number;
  wickets: number;
  balls: string[];
}

export interface CricketInningsDetails {
  battingTeam: "team1" | "team2";
  runs: number;
  wickets: number;
  legalBalls: number;
  extras: {
    wide: number;
    noBall: number;
    bye?: number;
    legBye?: number;
    penalty?: number;
  };
  batters: CricketBatterStat[];
  bowlers: CricketBowlerStat[];
  fallOfWickets?: CricketFallOfWicket[];
  partnership?: { runs: number; balls: number };
  oversLog?: CricketOverSummary[];
  currentStriker?: string;
  currentNonStriker?: string;
  currentBowler?: string;
  recentBalls: string[];
}

export interface CricketSuperOverData {
  active: boolean;
  team1Runs: number;
  team1Wickets: number;
  team1Balls: number;
  team2Runs: number;
  team2Wickets: number;
  team2Balls: number;
  winner?: string;
}

export interface CricketScoreData {
  matchState: CricketMatchState;
  stage?: "league" | "semi_final" | "final";
  isFinal?: boolean;
  tossWinner?: string;
  tossDecision?: "bat" | "bowl";
  totalOvers?: number;
  maxOversPerBowler?: number;
  powerplayOvers?: number;
  bowlingPattern?: number[];
  inningsNumber?: 1 | 2;
  freeHit?: boolean;
  winnerSide?: "team1" | "team2" | "tie" | "no_result";
  team1: TeamInningsScore;
  team2: TeamInningsScore;
  innings1?: CricketInningsDetails;
  innings2?: CricketInningsDetails;
  superOver?: CricketSuperOverData;
  /** Optional short ticker/status e.g. "BHV need 24 runs in 18 balls" or "Bhavnagar Warriors won by 15 runs" */
  summaryNote?: string;
  /** Optional current crease / live commentary note */
  liveNote?: string;
  playerOfTheMatch?: PlayerOfTheMatch;
  poll?: MatchFanPoll;
  team1VerifiedPlayers?: MatchPlayerEntry[];
  team2VerifiedPlayers?: MatchPlayerEntry[];
  team1Playing?: MatchPlayerEntry[];
  team2Playing?: MatchPlayerEntry[];
  team1Players?: MatchPlayerEntry[];
  team2Players?: MatchPlayerEntry[];
}

/**
 * Controls whether public live scoring / match center pages & schedule links are visible.
 * - Enabled automatically on localhost (development) and Vercel Preview deployments.
 * - Disabled on Production website unless NEXT_PUBLIC_SCORING_ENABLED="true".
 */
export function isScoringEnabled(): boolean {
  const explicit = process.env.NEXT_PUBLIC_SCORING_ENABLED;
  if (explicit === "false") return false;
  return true;
}

export function formatBallsToOvers(legalBalls: number): string {
  const b = Math.max(0, Math.floor(legalBalls));
  const ov = Math.floor(b / 6);
  const rem = b % 6;
  return rem === 0 ? String(ov) : `${ov}.${rem}`;
}

/**
 * Returns the maximum overs a bowler is allowed to bowl given an optional
 * tournament bowling quota pattern (e.g. [3, 3, 2, 2] for 10-over Boys League).
 */
export function getBowlerAllowedMaxOvers(
  bowlers: CricketBowlerStat[],
  bowlerName: string,
  fallbackMax: number,
  bowlingPattern?: number[]
): number {
  if (!bowlingPattern || bowlingPattern.length === 0) {
    return fallbackMax;
  }
  const sorted = [...bowlingPattern].sort((a, b) => b - a);
  let allowed = sorted[0] ?? fallbackMax;
  const others = bowlers.filter((b) => b.name !== bowlerName);
  for (let k = allowed; k >= 2; k--) {
    const slotsAtLeastK = sorted.filter((v) => v >= k).length;
    const othersAtLeastK = others.filter(
      (b) => Math.ceil(b.legalBalls / 6) >= k
    ).length;
    if (othersAtLeastK >= slotsAtLeastK) {
      allowed = Math.min(allowed, k - 1);
    }
  }
  return Math.max(1, allowed);
}

export type ChessMatchState = "upcoming" | "live" | "completed";
export type ChessBoardResult = "pending" | "team1" | "team2" | "draw";
export type ChessWhiteSide = "none" | "team1" | "team2";

export interface ChessBoardEntry {
  boardNo: 1 | 2 | 3;
  team1Player?: MatchPlayerEntry;
  team2Player?: MatchPlayerEntry;
  /** Which team won toss / plays White on this board */
  whiteSide: ChessWhiteSide;
  result: ChessBoardResult;
  clockStartedAt?: string;
  clockDurationSec?: number;
  clockStatus?: "idle" | "running" | "paused" | "finished";
  clockRemainingSec?: number;
}

export interface ChessScoreData {
  matchState: ChessMatchState;
  /** ISO timestamp when 20-minute clock started */
  clockStartedAt?: string;
  /** Remaining seconds if paused, or total duration (default 1200 = 20 mins) */
  clockDurationSec: number;
  clockStatus: "idle" | "running" | "paused" | "finished";
  /** Remaining seconds snapshot when paused */
  clockRemainingSec?: number;
  /** Verified scanned players for Team 1 (up to 3) */
  team1VerifiedPlayers: MatchPlayerEntry[];
  /** Verified scanned players for Team 2 (up to 3) */
  team2VerifiedPlayers: MatchPlayerEntry[];
  /** 3 boards */
  boards: ChessBoardEntry[];
  summaryNote?: string;
}

export type TugOfWarMatchState = "upcoming" | "toss" | "live" | "completed";
export type TugOfWarSetStatus = "pending" | "live" | "completed" | "not_needed";
export type TugOfWarSide = "left" | "right";

export interface TugOfWarSetEntry {
  setNo: 1 | 2 | 3;
  status: TugOfWarSetStatus;
  winner: "pending" | "team1" | "team2";
  team1Side?: TugOfWarSide;
  team1Playing: MatchPlayerEntry[];
  team2Playing: MatchPlayerEntry[];
}

export interface TugOfWarScoreData {
  matchState: TugOfWarMatchState;
  tossWinner?: string;
  tossSideChoice?: TugOfWarSide;
  team1VerifiedPlayers: MatchPlayerEntry[];
  team2VerifiedPlayers: MatchPlayerEntry[];
  sets: TugOfWarSetEntry[];
  summaryNote?: string;
}

export type CarromMatchState = "upcoming" | "toss" | "live" | "completed";
export type CarromRoundStatus = "pending" | "live" | "completed" | "not_needed";

export interface CarromRoundEntry {
  roundNo: number;
  gameNo?: 1 | 2 | 3;
  subSetNo?: 1 | 2 | 3;
  format: "Singles" | "Doubles";
  status: CarromRoundStatus;
  winner: "pending" | "team1" | "team2";
  loserCoinsLeft?: number;
  team1Score?: number;
  team2Score?: number;
  team1Players: MatchPlayerEntry[];
  team2Players: MatchPlayerEntry[];
  clockStatus: "idle" | "running" | "paused" | "finished";
  clockDurationSec: number; // 600 = 10 minutes
  clockStartedAt?: string;
  clockRemainingSec?: number;
}

export interface CarromScoreData {
  matchState: CarromMatchState;
  tossWinner?: string;
  tossDecision?: string;
  team1VerifiedPlayers: MatchPlayerEntry[];
  team2VerifiedPlayers: MatchPlayerEntry[];
  rounds: CarromRoundEntry[];
  summaryNote?: string;
}

export type PickleballMatchState = "upcoming" | "toss" | "live" | "completed";
export type PickleballRoundStatus = "pending" | "live" | "completed" | "not_needed";

export interface PickleballGameScore {
  gameNo: 1 | 2 | 3;
  team1Points: number;
  team2Points: number;
  servingSide: "team1" | "team2";
  winner: "pending" | "team1" | "team2";
}

export interface PickleballRoundEntry {
  roundNo: 1 | 2 | 3;
  format: "Singles" | "Doubles";
  status: PickleballRoundStatus;
  winner: "pending" | "team1" | "team2";
  team1Players: MatchPlayerEntry[];
  team2Players: MatchPlayerEntry[];
  games: PickleballGameScore[];
}

export interface PickleballScoreData {
  matchState: PickleballMatchState;
  isFinal?: boolean;
  gamesPerRound: 1 | 3;
  tossWinner?: string;
  tossDecision?: "serve" | "receive" | "side";
  team1VerifiedPlayers: MatchPlayerEntry[];
  team2VerifiedPlayers: MatchPlayerEntry[];
  rounds: PickleballRoundEntry[];
  summaryNote?: string;
}

export type ThrowballMatchState = "upcoming" | "toss" | "live" | "completed";
export type ThrowballSetStatus = "pending" | "live" | "completed" | "not_needed";

export interface ThrowballSetEntry {
  setNo: 1 | 2 | 3;
  status: ThrowballSetStatus;
  team1Points: number;
  team2Points: number;
  servingSide: "team1" | "team2";
  winner: "pending" | "team1" | "team2";
  team1Playing: MatchPlayerEntry[];
  team2Playing: MatchPlayerEntry[];
}

export interface ThrowballScoreData {
  matchState: ThrowballMatchState;
  tossWinner?: string;
  tossDecision?: "serve" | "receive" | "side";
  team1VerifiedPlayers: MatchPlayerEntry[];
  team2VerifiedPlayers: MatchPlayerEntry[];
  sets: ThrowballSetEntry[];
  summaryNote?: string;
}

export type RacketMatchState = "upcoming" | "toss" | "live" | "completed";
export type RacketSetStatus = "pending" | "live" | "completed" | "not_needed";

export interface RacketSetEntry {
  setNo: number;
  gameNo?: 1 | 2 | 3;
  subSetNo?: 1 | 2 | 3;
  format: "Singles" | "Doubles";
  status: RacketSetStatus;
  team1Points: number;
  team2Points: number;
  initialServingSide?: "team1" | "team2";
  servingSide: "team1" | "team2";
  winner: "pending" | "team1" | "team2";
  team1Players: MatchPlayerEntry[];
  team2Players: MatchPlayerEntry[];
}

export interface RacketScoreData {
  matchState: RacketMatchState;
  tossWinner?: string;
  tossDecision?: "serve" | "receive" | "side";
  team1VerifiedPlayers: MatchPlayerEntry[];
  team2VerifiedPlayers: MatchPlayerEntry[];
  sets: RacketSetEntry[];
  summaryNote?: string;
}

export type VolleyballMatchState = "upcoming" | "toss" | "live" | "completed";
export type VolleyballSetStatus = "pending" | "live" | "completed" | "not_needed";

export interface VolleyballSetEntry {
  setNo: 1 | 2 | 3 | 4 | 5;
  status: VolleyballSetStatus;
  team1Points: number;
  team2Points: number;
  servingSide: "team1" | "team2";
  team1TimeoutUsed?: boolean;
  team2TimeoutUsed?: boolean;
  winner: "pending" | "team1" | "team2";
  team1Playing: MatchPlayerEntry[];
  team2Playing: MatchPlayerEntry[];
}

export interface VolleyballScoreData {
  matchState: VolleyballMatchState;
  isFinal: boolean;
  maxSets: 3 | 5;
  targetPoints: 15 | 25;
  tossWinner?: string;
  tossDecision?: "serve" | "receive" | "side";
  team1VerifiedPlayers: MatchPlayerEntry[];
  team2VerifiedPlayers: MatchPlayerEntry[];
  sets: VolleyballSetEntry[];
  summaryNote?: string;
}

export type KhoKhoMatchState = "upcoming" | "toss" | "live" | "completed";
export type KhoKhoTurnStatus = "pending" | "live" | "completed";

export interface KhoKhoTurnEntry {
  turnNo: 1 | 2;
  chasingTeam: "team1" | "team2";
  status: KhoKhoTurnStatus;
  points: number;
  clockStatus: "idle" | "running" | "paused" | "finished";
  clockDurationSec: number;
  clockStartedAt?: string;
  clockRemainingSec?: number;
}

export interface KhoKhoScoreData {
  matchState: KhoKhoMatchState;
  tossWinner?: string;
  tossDecision?: "chase" | "defend";
  team1VerifiedPlayers: MatchPlayerEntry[];
  team2VerifiedPlayers: MatchPlayerEntry[];
  team1Playing: MatchPlayerEntry[];
  team2Playing: MatchPlayerEntry[];
  turns: KhoKhoTurnEntry[];
  winnerSide?: "team1" | "team2" | "tie";
  summaryNote?: string;
}

export type FootballMatchState =
  | "upcoming"
  | "toss"
  | "half1"
  | "halftime"
  | "half2"
  | "penalties"
  | "completed";

export interface FootballEvent {
  id: string;
  half: 1 | 2;
  minute: number;
  team: "team1" | "team2";
  type: "goal" | "yellow" | "red" | "sub";
  playerName?: string;
  playerOutName?: string;
}

export interface FootballPenaltyKick {
  kickNo: number;
  team: "team1" | "team2";
  playerName?: string;
  result: "scored" | "missed";
}

export interface FootballScoreData {
  matchState: FootballMatchState;
  tossWinner?: string;
  tossDecision?: "kickoff" | "side";
  halfDurationSec: number; // 1200 = 20 minutes per half
  currentHalf: 1 | 2;
  clockStatus: "idle" | "running" | "paused" | "finished";
  clockStartedAt?: string;
  clockRemainingSec: number;
  team1Score: number;
  team2Score: number;
  team1Half1: number;
  team1Half2: number;
  team2Half1: number;
  team2Half2: number;
  events: FootballEvent[];
  penaltiesActive: boolean;
  penaltyKicks: FootballPenaltyKick[];
  team1Penalties: number;
  team2Penalties: number;
  winner?: "team1" | "team2" | "draw";
  bestDefender?: string;
  bestGoalkeeper?: string;
  summaryNote?: string;
  team1VerifiedPlayers: MatchPlayerEntry[];
  team2VerifiedPlayers: MatchPlayerEntry[];
  team1Playing: MatchPlayerEntry[];
  team2Playing: MatchPlayerEntry[];
  team1Players?: MatchPlayerEntry[];
  team2Players?: MatchPlayerEntry[];
}

export interface MatchCenterRecord {
  matchKey: string;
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
  streamUrl?: string;
  cricket: CricketScoreData;
  chess?: ChessScoreData;
  tugOfWar?: TugOfWarScoreData;
  carrom?: CarromScoreData;
  football?: FootballScoreData;
  pickleball?: PickleballScoreData;
  throwball?: ThrowballScoreData;
  tableTennis?: RacketScoreData;
  badminton?: RacketScoreData;
  volleyball?: VolleyballScoreData;
  khoKho?: KhoKhoScoreData;
  updatedAt?: string;
  updatedBy?: string;
  cricketRevision?: number;
}

export function buildDefaultCarromRounds(): CarromRoundEntry[] {
  const out: CarromRoundEntry[] = [];
  for (let gameIdx = 0; gameIdx < 3; gameIdx++) {
    const gameNo = (gameIdx + 1) as 1 | 2 | 3;
    const format: "Singles" | "Doubles" = gameIdx === 1 ? "Doubles" : "Singles";
    for (let subIdx = 0; subIdx < 3; subIdx++) {
      const subSetNo = (subIdx + 1) as 1 | 2 | 3;
      out.push({
        roundNo: gameIdx * 3 + subIdx + 1,
        gameNo,
        subSetNo,
        format,
        status: "pending",
        winner: "pending",
        team1Players: [],
        team2Players: [],
        clockStatus: "idle",
        clockDurationSec: 600,
        clockRemainingSec: 600,
      });
    }
  }
  return out;
}

export function normalizeCarromRounds(
  rounds?: CarromRoundEntry[]
): CarromRoundEntry[] {
  const base = buildDefaultCarromRounds();
  if (!Array.isArray(rounds) || rounds.length === 0) return base;
  if (rounds.length === 9) {
    return rounds.map((r, idx) => ({
      ...base[idx],
      ...r,
      roundNo: idx + 1,
      gameNo: (Math.floor(idx / 3) + 1) as 1 | 2 | 3,
      subSetNo: ((idx % 3) + 1) as 1 | 2 | 3,
      format: Math.floor(idx / 3) === 1 ? "Doubles" : "Singles",
    }));
  }
  // Legacy 3-round fallback: map each round into set 1 of its game
  const migrated = [...base];
  for (let g = 0; g < Math.min(3, rounds.length); g++) {
    const targetIdx = g * 3;
    migrated[targetIdx] = {
      ...migrated[targetIdx],
      ...rounds[g],
      roundNo: targetIdx + 1,
      gameNo: (g + 1) as 1 | 2 | 3,
      subSetNo: 1,
      format: g === 1 ? "Doubles" : "Singles",
    };
  }
  return migrated;
}

export interface CarromGameSummary {
  gameNo: 1 | 2 | 3;
  format: "Singles" | "Doubles";
  team1Sets: number;
  team2Sets: number;
  winner: "pending" | "team1" | "team2";
}

export function computeCarromTotals(rounds: CarromRoundEntry[]): {
  team1Rounds: number;
  team2Rounds: number;
  team1Games: number;
  team2Games: number;
  team1Sets: number;
  team2Sets: number;
  games: CarromGameSummary[];
} {
  if (rounds.length >= 9) {
    const games: CarromGameSummary[] = [];
    let team1Games = 0;
    let team2Games = 0;
    let totalT1Sets = 0;
    let totalT2Sets = 0;

    for (let g = 0; g < 3; g++) {
      const slice = rounds.slice(g * 3, g * 3 + 3);
      let gT1 = 0;
      let gT2 = 0;
      for (const r of slice) {
        if (r.winner === "team1") gT1 += 1;
        else if (r.winner === "team2") gT2 += 1;
      }
      totalT1Sets += gT1;
      totalT2Sets += gT2;
      const winner: "pending" | "team1" | "team2" =
        gT1 >= 2 ? "team1" : gT2 >= 2 ? "team2" : "pending";
      if (winner === "team1") team1Games += 1;
      else if (winner === "team2") team2Games += 1;

      games.push({
        gameNo: (g + 1) as 1 | 2 | 3,
        format: g === 1 ? "Doubles" : "Singles",
        team1Sets: gT1,
        team2Sets: gT2,
        winner,
      });
    }

    return {
      team1Rounds: team1Games,
      team2Rounds: team2Games,
      team1Games,
      team2Games,
      team1Sets: totalT1Sets,
      team2Sets: totalT2Sets,
      games,
    };
  }

  let team1Rounds = 0;
  let team2Rounds = 0;
  for (const r of rounds) {
    if (r.winner === "team1") team1Rounds += 1;
    else if (r.winner === "team2") team2Rounds += 1;
  }
  return {
    team1Rounds,
    team2Rounds,
    team1Games: team1Rounds,
    team2Games: team2Rounds,
    team1Sets: team1Rounds,
    team2Sets: team2Rounds,
    games: [],
  };
}

export function computePickleballTotals(rounds: PickleballRoundEntry[]): {
  team1Rounds: number;
  team2Rounds: number;
  team1Games: number;
  team2Games: number;
  team1Points: number;
  team2Points: number;
} {
  let team1Rounds = 0;
  let team2Rounds = 0;
  let team1Games = 0;
  let team2Games = 0;
  let team1Points = 0;
  let team2Points = 0;
  for (const r of rounds) {
    if (r.winner === "team1") team1Rounds += 1;
    else if (r.winner === "team2") team2Rounds += 1;
    for (const g of r.games ?? []) {
      team1Points += g.team1Points ?? 0;
      team2Points += g.team2Points ?? 0;
      if (g.winner === "team1") team1Games += 1;
      else if (g.winner === "team2") team2Games += 1;
    }
  }
  return { team1Rounds, team2Rounds, team1Games, team2Games, team1Points, team2Points };
}

export function getCarromGamePlayers(
  rounds: CarromRoundEntry[],
  side: "team1" | "team2",
  gameIdx: 0 | 1 | 2
): MatchPlayerEntry[] {
  const key = side === "team1" ? "team1Players" : "team2Players";
  if (rounds.length >= 9) {
    return rounds[gameIdx * 3]?.[key] ?? [];
  }
  return rounds[gameIdx]?.[key] ?? [];
}

export function isCarromPlayerBlocked(
  rounds: CarromRoundEntry[],
  side: "team1" | "team2",
  targetGameIdx: 0 | 1 | 2,
  playerName: string
): { blocked: boolean; reason?: string } {
  const g0 = getCarromGamePlayers(rounds, side, 0).map((p) => p.name);
  const g1 = getCarromGamePlayers(rounds, side, 1).map((p) => p.name);
  const g2 = getCarromGamePlayers(rounds, side, 2).map((p) => p.name);

  if (targetGameIdx === 0) {
    if (g2.includes(playerName)) {
      return {
        blocked: true,
        reason: "Same player cannot play both Singles games (Game 1 & Game 3).",
      };
    }
    if (g2.length === 1 && g1.length === 2) {
      const distinct = new Set([playerName, ...g1, ...g2]);
      if (distinct.size < 3) {
        return {
          blocked: true,
          reason: "Minimum 3 distinct players must play across Games 1–3.",
        };
      }
    }
  } else if (targetGameIdx === 1) {
    if (g0.length === 1 && g2.length === 1 && g1.length === 1) {
      const distinct = new Set([...g0, ...g1, playerName, ...g2]);
      if (distinct.size < 3) {
        return {
          blocked: true,
          reason: "Minimum 3 distinct players must play across Games 1–3.",
        };
      }
    }
  } else if (targetGameIdx === 2) {
    if (g0.includes(playerName)) {
      return {
        blocked: true,
        reason: "Same player cannot play both Singles games (Game 1 & Game 3).",
      };
    }
    if (g0.length === 1 && g1.length === 2) {
      const distinct = new Set([...g0, ...g1, playerName]);
      if (distinct.size < 3) {
        return {
          blocked: true,
          reason: "Minimum 3 distinct players must play across Games 1–3.",
        };
      }
    }
  }

  return { blocked: false };
}

export function validateCarromLineup(
  rounds: CarromRoundEntry[],
  side: "team1" | "team2"
): string | null {
  const g0 = getCarromGamePlayers(rounds, side, 0).map((p) => p.name);
  const g1 = getCarromGamePlayers(rounds, side, 1).map((p) => p.name);
  const g2 = getCarromGamePlayers(rounds, side, 2).map((p) => p.name);

  for (const name of g0) {
    if (g2.includes(name)) {
      return `${name} cannot play both Singles games (Game 1 & Game 3).`;
    }
  }
  if (g0.length === 1 && g1.length === 2 && g2.length === 1) {
    const distinct = new Set([...g0, ...g1, ...g2]);
    if (distinct.size < 3) {
      return "Minimum 3 distinct players must play across the 3 Carrom games.";
    }
  }
  return null;
}

export function countPlayerCarromRounds(
  rounds: CarromRoundEntry[],
  side: "team1" | "team2",
  playerName: string
): number {
  if (rounds.length >= 9) {
    let count = 0;
    for (let g = 0; g < 3; g++) {
      const players = getCarromGamePlayers(rounds, side, g as 0 | 1 | 2);
      if (players.some((p) => p.name === playerName)) count += 1;
    }
    return count;
  }
  const key = side === "team1" ? "team1Players" : "team2Players";
  let count = 0;
  for (const r of rounds) {
    if (r[key].some((p) => p.name === playerName)) count += 1;
  }
  return count;
}

export function computeTugOfWarTotals(sets: TugOfWarSetEntry[]): {
  team1Sets: number;
  team2Sets: number;
} {
  let team1Sets = 0;
  let team2Sets = 0;
  for (const s of sets) {
    if (s.winner === "team1") team1Sets += 1;
    else if (s.winner === "team2") team2Sets += 1;
  }
  return { team1Sets, team2Sets };
}

export function computeThrowballTotals(sets: ThrowballSetEntry[]): {
  team1Sets: number;
  team2Sets: number;
  team1Points: number;
  team2Points: number;
} {
  let team1Sets = 0;
  let team2Sets = 0;
  let team1Points = 0;
  let team2Points = 0;
  for (const s of sets) {
    team1Points += s.team1Points ?? 0;
    team2Points += s.team2Points ?? 0;
    if (s.winner === "team1") team1Sets += 1;
    else if (s.winner === "team2") team2Sets += 1;
  }
  return { team1Sets, team2Sets, team1Points, team2Points };
}

export function buildDefaultTableTennisSets(
  firstServer: "team1" | "team2" = "team1"
): RacketSetEntry[] {
  const other: "team1" | "team2" = firstServer === "team1" ? "team2" : "team1";
  const formats: Array<{ gameNo: 1 | 2 | 3; format: "Singles" | "Doubles" }> = [
    { gameNo: 1, format: "Singles" },
    { gameNo: 2, format: "Doubles" },
    { gameNo: 3, format: "Singles" },
  ];
  const sets: RacketSetEntry[] = [];
  let setNo = 1;
  for (const g of formats) {
    for (const subSetNo of [1, 2, 3] as const) {
      const initServe = subSetNo % 2 === 1 ? firstServer : other;
      sets.push({
        setNo,
        gameNo: g.gameNo,
        subSetNo,
        format: g.format,
        status: "pending",
        team1Points: 0,
        team2Points: 0,
        initialServingSide: initServe,
        servingSide: initServe,
        winner: "pending",
        team1Players: [],
        team2Players: [],
      });
      setNo += 1;
    }
  }
  return sets;
}

export function computeTableTennisAutoServe(
  initialServer: "team1" | "team2",
  p1: number,
  p2: number,
  format: "Singles" | "Doubles"
): "team1" | "team2" {
  const targetPts = format === "Doubles" ? 21 : 11;
  const deuceAt = targetPts - 1; // 10 for Singles, 20 for Doubles
  const block = format === "Doubles" ? 5 : 2;
  const total = Math.max(0, p1) + Math.max(0, p2);
  let flips: number;
  if (p1 >= deuceAt && p2 >= deuceAt) {
    const baseFlips = Math.floor((2 * deuceAt) / block);
    const extraFlips = Math.max(0, total - 2 * deuceAt);
    flips = baseFlips + extraFlips;
  } else {
    flips = Math.floor(total / block);
  }
  return flips % 2 === 0
    ? initialServer
    : initialServer === "team1"
      ? "team2"
      : "team1";
}

export function computeTableTennisTotals(sets: RacketSetEntry[]): {
  team1Games: number;
  team2Games: number;
  team1Sets: number;
  team2Sets: number;
  team1Points: number;
  team2Points: number;
  games: Array<{
    gameNo: 1 | 2 | 3;
    format: "Singles" | "Doubles";
    team1SubSets: number;
    team2SubSets: number;
    winner: "pending" | "team1" | "team2";
    sets: RacketSetEntry[];
  }>;
} {
  const normalized = sets.length >= 9 ? sets.slice(0, 9) : buildDefaultTableTennisSets();
  let team1Games = 0;
  let team2Games = 0;
  let team1Sets = 0;
  let team2Sets = 0;
  let team1Points = 0;
  let team2Points = 0;

  const games = ([1, 2, 3] as const).map((gameNo, gIdx) => {
    const slice = normalized.slice(gIdx * 3, gIdx * 3 + 3);
    const format: "Singles" | "Doubles" = gameNo === 2 ? "Doubles" : "Singles";
    let g1 = 0;
    let g2 = 0;
    for (const s of slice) {
      team1Points += s.team1Points ?? 0;
      team2Points += s.team2Points ?? 0;
      if (s.winner === "team1") {
        g1 += 1;
        team1Sets += 1;
      } else if (s.winner === "team2") {
        g2 += 1;
        team2Sets += 1;
      }
    }
    const winner: "pending" | "team1" | "team2" =
      g1 >= 2 ? "team1" : g2 >= 2 ? "team2" : "pending";
    if (winner === "team1") team1Games += 1;
    else if (winner === "team2") team2Games += 1;
    return {
      gameNo,
      format,
      team1SubSets: g1,
      team2SubSets: g2,
      winner,
      sets: slice,
    };
  });

  return {
    team1Games,
    team2Games,
    team1Sets,
    team2Sets,
    team1Points,
    team2Points,
    games,
  };
}

export function computeRacketTotals(sets: RacketSetEntry[]): {
  team1Sets: number;
  team2Sets: number;
  team1Points: number;
  team2Points: number;
} {
  let team1Sets = 0;
  let team2Sets = 0;
  let team1Points = 0;
  let team2Points = 0;
  for (const s of sets) {
    team1Points += s.team1Points ?? 0;
    team2Points += s.team2Points ?? 0;
    if (s.winner === "team1") team1Sets += 1;
    else if (s.winner === "team2") team2Sets += 1;
  }
  return { team1Sets, team2Sets, team1Points, team2Points };
}

export function computeVolleyballTotals(sets: VolleyballSetEntry[]): {
  team1Sets: number;
  team2Sets: number;
  team1Points: number;
  team2Points: number;
} {
  let team1Sets = 0;
  let team2Sets = 0;
  let team1Points = 0;
  let team2Points = 0;
  for (const s of sets) {
    team1Points += s.team1Points ?? 0;
    team2Points += s.team2Points ?? 0;
    if (s.winner === "team1") team1Sets += 1;
    else if (s.winner === "team2") team2Sets += 1;
  }
  return { team1Sets, team2Sets, team1Points, team2Points };
}

export function computeKhoKhoTotals(turns: KhoKhoTurnEntry[]): {
  team1Points: number;
  team2Points: number;
} {
  let team1Points = 0;
  let team2Points = 0;
  for (const t of turns) {
    if (t.chasingTeam === "team1") team1Points += t.points ?? 0;
    else if (t.chasingTeam === "team2") team2Points += t.points ?? 0;
  }
  return { team1Points, team2Points };
}

export function computeClockRemainingSec(
  clock: {
    clockStatus?: "idle" | "running" | "paused" | "finished";
    clockStartedAt?: string;
    clockDurationSec?: number;
    clockRemainingSec?: number;
  },
  nowMs: number,
  defaultSec = 1200
): number {
  if (clock.clockStatus === "finished") return 0;
  const base = clock.clockRemainingSec ?? clock.clockDurationSec ?? defaultSec;
  if (clock.clockStatus === "running" && clock.clockStartedAt) {
    const elapsed = Math.max(
      0,
      Math.floor((nowMs - new Date(clock.clockStartedAt).getTime()) / 1000)
    );
    return Math.max(0, base - elapsed);
  }
  return base;
}

export function computeChessTotals(boards: ChessBoardEntry[]): {
  team1Points: number;
  team2Points: number;
} {
  let team1Points = 0;
  let team2Points = 0;
  for (const b of boards) {
    if (b.result === "team1") team1Points += 1;
    else if (b.result === "team2") team2Points += 1;
    else if (b.result === "draw") {
      team1Points += 0.5;
      team2Points += 0.5;
    }
  }
  return { team1Points, team2Points };
}

export function slugifyPart(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function buildMatchSlug(
  team1Name: string,
  team2Name: string,
  matchNo: string | number
): string {
  const t1 = slugifyPart(team1Name);
  const t2 = slugifyPart(team2Name);
  const no = slugifyPart(String(matchNo));
  return `${t1}vs${t2}${no}`;
}

export function buildMatchUrl(
  division: DivisionScope,
  sportName: string,
  team1Name: string,
  team2Name: string,
  matchNo: string | number
): string {
  const sportSlug = slugifyPart(sportName);
  const matchSlug = buildMatchSlug(team1Name, team2Name, matchNo);
  return `/${division}/${sportSlug}/${matchSlug}`;
}

export function parseVsTeams(label: string): { team1: string; team2: string } | null {
  const parts = label.split(/\s+VS\s+/i);
  if (parts.length !== 2) return null;
  return {
    team1: parts[0].trim(),
    team2: parts[1].trim(),
  };
}

/** Map official tournament team names to registration branch names in MongoDB */
export const TEAM_TO_BRANCH: Record<string, string> = {
  "Ahmedabad Attackers": "Ahmedabad",
  "Andheri Aces": "Andheri, Mumbai",
  "Bhavnagar Warriors": "Bhavnagar",
  "Sandhurst Strikers": "Sandhurst Road, Mumbai",
  "Spirit of Pune": "Pune",
  "Valorious VVN": "Vallabh Vidyanagar",
  "Victorious Vadodara": "Vadodara",
  "Surtified Rebels": "Surat",
};

export function teamNameToBranch(teamName: string): string | null {
  if (TEAM_TO_BRANCH[teamName]) return TEAM_TO_BRANCH[teamName];
  const lower = teamName.toLowerCase();
  for (const [team, branch] of Object.entries(TEAM_TO_BRANCH)) {
    if (lower.includes(branch.toLowerCase()) || team.toLowerCase() === lower) {
      return branch;
    }
  }
  if (lower.includes("andheri")) return "Andheri, Mumbai";
  if (lower.includes("sandhurst")) return "Sandhurst Road, Mumbai";
  if (lower.includes("vvn") || lower.includes("vidyanagar")) return "Vallabh Vidyanagar";
  if (lower.includes("vadodara")) return "Vadodara";
  if (lower.includes("ahmedabad")) return "Ahmedabad";
  if (lower.includes("bhavnagar")) return "Bhavnagar";
  if (lower.includes("pune")) return "Pune";
  if (lower.includes("surat") || lower.includes("surtified")) return "Surat";
  return null;
}

export function teamShortCode(teamName: string): string {
  const lower = teamName.toLowerCase();
  if (lower.includes("bhavnagar")) return "BHV";
  if (lower.includes("vadodara")) return "VAD";
  if (lower.includes("ahmedabad")) return "AMD";
  if (lower.includes("andheri")) return "AND";
  if (lower.includes("sandhurst")) return "SND";
  if (lower.includes("pune")) return "PUN";
  if (lower.includes("vvn")) return "VVN";
  if (lower.includes("surat") || lower.includes("surtified")) return "SUR";
  return teamName.slice(0, 3).toUpperCase();
}

export function oversToDecimal(overs: string): number {
  const clean = (overs || "0").trim();
  const [wholeStr, ballsStr] = clean.split(".");
  const whole = Number.parseInt(wholeStr || "0", 10);
  const balls = Number.parseInt(ballsStr || "0", 10);
  if (!Number.isFinite(whole) || whole < 0) return 0;
  const validBalls = Number.isFinite(balls) && balls >= 0 && balls < 6 ? balls : 0;
  return whole + validBalls / 6;
}

export function calculateCrr(runs: number, overs: string): string {
  const dec = oversToDecimal(overs);
  if (dec <= 0) return "0.0";
  return (runs / dec).toFixed(1);
}

/** Convert YouTube / watch / live URLs into an embeddable iframe src */
export function toEmbedStreamUrl(rawUrl?: string): string | null {
  const url = (rawUrl ?? "").trim();
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("youtube.com")) {
      if (parsed.pathname.startsWith("/embed/")) return url;
      if (parsed.pathname.startsWith("/live/")) {
        const id = parsed.pathname.split("/live/")[1]?.split("/")[0];
        if (id) return `https://www.youtube.com/embed/${id}?autoplay=0&rel=0`;
      }
      const v = parsed.searchParams.get("v");
      if (v) return `https://www.youtube.com/embed/${v}?autoplay=0&rel=0`;
    }
    if (parsed.hostname === "youtu.be") {
      const id = parsed.pathname.replace(/^\//, "").split("/")[0];
      if (id) return `https://www.youtube.com/embed/${id}?autoplay=0&rel=0`;
    }
    return url;
  } catch {
    return null;
  }
}
