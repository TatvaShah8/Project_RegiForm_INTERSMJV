import { z } from "zod";
import { authError } from "@/lib/firebase-admin";
import { readJson } from "@/lib/request-body";
import { badInput, validationError } from "@/lib/registration-helpers";
import { authenticatedCommandUser } from "@/lib/admin-access-server";
import { matchScores } from "@/lib/mongodb";
import {
  buildMatchKey,
  findScheduleMatchBySlug,
  getMatchCenterData,
  loadRegisteredTeamPlayers,
} from "@/lib/match-scoring-server";
import {
  canAccessDivision,
  canAccessSport,
  type DivisionScope,
} from "@/lib/admin-access";

export const runtime = "nodejs";

const teamInningsSchema = z.object({
  runs: z.number().int().min(0).max(2000),
  wickets: z.number().int().min(0).max(15),
  overs: z.string().trim().min(1).max(12),
  yetToBat: z.boolean(),
});

const playerEntrySchema = z.object({
  name: z.string().trim().min(1).max(100),
  role: z.string().trim().max(80).default("Squad Player"),
  badge: z.string().trim().max(20).optional(),
  photoUrl: z.string().trim().max(1000).optional(),
  jerseyNumber: z.number().int().min(0).max(999).nullable().optional(),
});

const putScoringSchema = z.object({
  division: z.enum(["boys", "girls"]),
  sport: z.string().trim().min(1).max(60),
  matchSlug: z.string().trim().min(1).max(160),
  venue: z.string().trim().max(80).optional(),
  streamUrl: z.string().trim().max(500).optional().default(""),
  cricket: z.object({
    matchState: z.enum([
      "upcoming",
      "toss",
      "live",
      "innings_break",
      "completed",
    ]),
    tossWinner: z.string().trim().max(80).optional(),
    tossDecision: z.enum(["bat", "bowl"]).optional(),
    totalOvers: z.number().int().min(1).max(100).optional(),
    team1: teamInningsSchema,
    team2: teamInningsSchema,
    summaryNote: z.string().trim().max(200).optional(),
    liveNote: z.string().trim().max(240).optional(),
    playerOfTheMatch: z
      .object({
        name: z.string().trim().max(100),
        team: z.string().trim().max(80),
        note: z.string().trim().max(160).optional(),
        photoUrl: z.string().trim().max(1000).optional(),
      })
      .optional(),
    team1Players: z.array(playerEntrySchema).max(30).optional(),
    team2Players: z.array(playerEntrySchema).max(30).optional(),
  }),
});

export async function GET(request: Request) {
  let access;
  try {
    access = (await authenticatedCommandUser(request, "manage_scoring")).access;
  } catch (error) {
    return authError(error);
  }

  const { searchParams } = new URL(request.url);
  const division = searchParams.get("division");
  const sport = searchParams.get("sport") || "";
  const matchSlug = searchParams.get("matchSlug") || "";
  const refreshRoster = searchParams.get("refreshRoster") === "1";

  if (division !== "boys" && division !== "girls") {
    return Response.json({ error: "Invalid division" }, { status: 400 });
  }
  if (!canAccessDivision(access, division)) {
    return Response.json(
      { error: "You do not have access to this division." },
      { status: 403 }
    );
  }

  const match = await getMatchCenterData(
    division as DivisionScope,
    sport,
    matchSlug
  );
  if (!match) {
    return Response.json({ error: "Match not found" }, { status: 404 });
  }
  if (!canAccessSport(access, match.sport)) {
    return Response.json(
      { error: "You do not have scoring access for this sport." },
      { status: 403 }
    );
  }

  if (refreshRoster) {
    const [p1, p2] = await Promise.all([
      loadRegisteredTeamPlayers(match.team1Name, division, match.sport),
      loadRegisteredTeamPlayers(match.team2Name, division, match.sport),
    ]);
    match.cricket.team1Players = p1;
    match.cricket.team2Players = p2;
  }

  return Response.json(
    { match },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function PUT(request: Request) {
  let access;
  try {
    access = (await authenticatedCommandUser(request, "manage_scoring")).access;
  } catch (error) {
    return authError(error);
  }

  try {
    const body = putScoringSchema.parse(await readJson(request, 128000));
    if (!canAccessDivision(access, body.division)) {
      return Response.json(
        { error: "You do not have access to this division." },
        { status: 403 }
      );
    }

    const lookup = await findScheduleMatchBySlug(
      body.division,
      body.sport,
      body.matchSlug
    );
    if (!lookup) {
      return Response.json({ error: "Match not found" }, { status: 404 });
    }
    if (!canAccessSport(access, lookup.sport)) {
      return Response.json(
        { error: "You do not have scoring access for this sport." },
        { status: 403 }
      );
    }

    const matchKey = buildMatchKey(
      body.division,
      lookup.sport,
      lookup.matchSlug
    );
    const now = new Date();
    const actor = access.email || access.uid;

    const col = await matchScores();
    const existingDoc = await col.findOne({ matchKey });
    const existingPoll = existingDoc?.cricket?.poll;
    const cricketToSave = {
      ...body.cricket,
      ...(existingPoll ? { poll: existingPoll } : {}),
    };

    await col.updateOne(
      { matchKey },
      {
        $set: {
          matchKey,
          division: body.division,
          sport: lookup.sport,
          matchSlug: lookup.matchSlug,
          venue: body.venue || undefined,
          streamUrl: body.streamUrl,
          cricket: cricketToSave,
          updatedAt: now,
          updatedBy: actor,
        },
        $setOnInsert: {
          createdAt: now,
        },
      },
      { upsert: true }
    );

    const updated = await getMatchCenterData(
      body.division,
      lookup.sport,
      lookup.matchSlug
    );
    return Response.json({ match: updated });
  } catch (error) {
    if (validationError(error)) return badInput(error);
    return Response.json(
      { error: "Could not save match score" },
      { status: 503 }
    );
  }
}

const patchStreamSchema = z.object({
  division: z.enum(["boys", "girls"]),
  sport: z.string().trim().min(1).max(60),
  matchSlug: z.string().trim().min(1).max(160),
  streamUrl: z.string().trim().max(500).default(""),
});

export async function PATCH(request: Request) {
  let access;
  try {
    access = (await authenticatedCommandUser(request, "manage_scoring")).access;
  } catch (error) {
    return authError(error);
  }

  try {
    const body = patchStreamSchema.parse(await readJson(request, 4096));
    if (!canAccessDivision(access, body.division)) {
      return Response.json(
        { error: "You do not have scoring access for this division." },
        { status: 403 }
      );
    }

    const lookup = await findScheduleMatchBySlug(
      body.division,
      body.sport,
      body.matchSlug
    );
    if (!lookup) {
      return Response.json({ error: "Match not found" }, { status: 404 });
    }
    if (!canAccessSport(access, lookup.sport)) {
      return Response.json(
        { error: "You do not have scoring access for this sport." },
        { status: 403 }
      );
    }

    const matchKey = buildMatchKey(
      body.division,
      lookup.sport,
      lookup.matchSlug
    );
    const now = new Date();
    const actor = access.email || access.uid;

    const col = await matchScores();
    await col.updateOne(
      { matchKey },
      {
        $set: {
          matchKey,
          division: body.division,
          sport: lookup.sport,
          matchSlug: lookup.matchSlug,
          streamUrl: body.streamUrl,
          updatedAt: now,
          updatedBy: actor,
        },
        $setOnInsert: {
          createdAt: now,
        },
      },
      { upsert: true }
    );

    const updated = await getMatchCenterData(
      body.division,
      lookup.sport,
      lookup.matchSlug
    );
    return Response.json({ match: updated });
  } catch (error) {
    if (validationError(error)) return badInput(error);
    return Response.json(
      { error: "Could not save live stream URL" },
      { status: 503 }
    );
  }
}
