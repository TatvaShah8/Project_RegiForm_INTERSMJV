import "server-only";
import { matchScores, registrations } from "@/lib/mongodb";
import { imageUrls } from "@/lib/supabase";
import { getLiveSchedule } from "@/lib/schedule-server";
import {
  buildMatchSlug,
  parseVsTeams,
  slugifyPart,
  teamNameToBranch,
  type CricketScoreData,
  type MatchCenterRecord,
  type MatchPlayerEntry,
} from "@/lib/match-scoring";
import type { DivisionScope } from "@/lib/admin-access";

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

export async function findScheduleMatchBySlug(
  division: DivisionScope,
  sportSlug: string,
  matchSlug: string
): Promise<ScheduleMatchLookup | null> {
  const targetSport = slugifyPart(sportSlug);
  const targetMatch = slugifyPart(matchSlug);
  const schedule = await getLiveSchedule(division);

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

    return await Promise.all(
      docs.map(async (doc) => {
        const urls = await imageUrls(
          Array.isArray(doc.imagePaths) ? doc.imagePaths.slice(0, 1) : []
        ).catch(() => []);
        const fullName = [doc.firstName, doc.surname]
          .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
          .join(" ");
        return {
          name: fullName || "Player",
          role: "Squad Player",
          jerseyNumber:
            typeof doc.jerseyNumber === "number" ? doc.jerseyNumber : null,
          photoUrl: urls[0] ?? undefined,
        };
      })
    );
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

export async function getMatchCenterData(
  division: DivisionScope,
  sportSlug: string,
  matchSlug: string
): Promise<MatchCenterRecord | null> {
  const lookup = await findScheduleMatchBySlug(division, sportSlug, matchSlug);
  if (!lookup) return null;

  const matchKey = buildMatchKey(division, lookup.sport, lookup.matchSlug);
  let savedDoc: Record<string, unknown> | null = null;
  try {
    const col = await matchScores();
    savedDoc = (await col.findOne({ matchKey })) as Record<string, unknown> | null;
  } catch {
    savedDoc = null;
  }

  const baseCricket = defaultCricketScore();
  const savedCricket =
    savedDoc && typeof savedDoc.cricket === "object" && savedDoc.cricket
      ? (savedDoc.cricket as Partial<CricketScoreData>)
      : {};

  const cricket: CricketScoreData = {
    ...baseCricket,
    ...savedCricket,
    team1: { ...baseCricket.team1, ...(savedCricket.team1 ?? {}) },
    team2: { ...baseCricket.team2, ...(savedCricket.team2 ?? {}) },
  };

  const [team1Players, team2Players] = await Promise.all([
    cricket.team1Players && cricket.team1Players.length > 0
      ? Promise.resolve(cricket.team1Players)
      : loadRegisteredTeamPlayers(lookup.team1Name, division, lookup.sport),
    cricket.team2Players && cricket.team2Players.length > 0
      ? Promise.resolve(cricket.team2Players)
      : loadRegisteredTeamPlayers(lookup.team2Name, division, lookup.sport),
  ]);

  cricket.team1Players = team1Players;
  cricket.team2Players = team2Players;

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
    updatedAt:
      savedDoc?.updatedAt instanceof Date
        ? savedDoc.updatedAt.toISOString()
        : undefined,
    updatedBy:
      typeof savedDoc?.updatedBy === "string" ? savedDoc.updatedBy : undefined,
  };
}
