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

export interface CricketScoreData {
  matchState: CricketMatchState;
  tossWinner?: string;
  tossDecision?: "bat" | "bowl";
  totalOvers?: number;
  team1: TeamInningsScore;
  team2: TeamInningsScore;
  /** Optional short ticker/status e.g. "BHV need 24 runs in 18 balls" or "Bhavnagar Warriors won by 15 runs" */
  summaryNote?: string;
  /** Optional current crease / live commentary note */
  liveNote?: string;
  playerOfTheMatch?: PlayerOfTheMatch;
  poll?: MatchFanPoll;
  team1Players?: MatchPlayerEntry[];
  team2Players?: MatchPlayerEntry[];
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
  updatedAt?: string;
  updatedBy?: string;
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
