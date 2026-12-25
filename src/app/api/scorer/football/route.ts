import { z } from "zod";
import { authError } from "@/lib/firebase-admin";
import { readJson } from "@/lib/request-body";
import { badInput, validationError } from "@/lib/registration-helpers";
import { canAccessDivision, canAccessSport } from "@/lib/admin-access";
import { matchScores } from "@/lib/mongodb";
import {
  authenticatedScorer,
  buildMatchKey,
  findScheduleMatchBySlug,
  hydrateMatch,
  verifyMatchAccessCode,
} from "@/lib/match-scoring-server";

export const runtime = "nodejs";

const playerSchema = z.object({
  name: z.string().trim().min(1).max(100),
  role: z.string().trim().max(80).default("Verified Football Player"),
  badge: z.string().trim().max(20).optional(),
  photoUrl: z.string().trim().max(1000).optional(),
  jerseyNumber: z.number().int().min(0).max(999).nullable().optional(),
});

const eventSchema = z.object({
  id: z.string().trim().min(1).max(60),
  half: z.union([z.literal(1), z.literal(2)]),
  minute: z.number().int().min(0).max(120),
  team: z.enum(["team1", "team2"]),
  type: z.enum(["goal", "yellow", "red", "sub"]),
  playerName: z.string().trim().max(100).optional(),
  playerOutName: z.string().trim().max(100).optional(),
});

const penaltyKickSchema = z.object({
  kickNo: z.number().int().min(1).max(30),
  team: z.enum(["team1", "team2"]),
  playerName: z.string().trim().max(100).optional(),
  result: z.enum(["scored", "missed"]),
});

const putFootballSchema = z.object({
  division: z.enum(["boys", "girls"]),
  sport: z.string().trim().min(1).max(60),
  matchSlug: z.string().trim().min(1).max(160),
  code: z.string().trim().regex(/^\d{6}$/),
  venue: z.string().trim().max(80).optional(),
  streamUrl: z.string().trim().max(500).optional().default(""),
  football: z.object({
    matchState: z.enum([
      "upcoming",
      "toss",
      "half1",
      "halftime",
      "half2",
      "penalties",
      "completed",
    ]),
    tossWinner: z.string().trim().max(80).optional(),
    tossDecision: z.enum(["kickoff", "side"]).optional(),
    halfDurationSec: z.number().int().min(60).max(3600).default(1200),
    currentHalf: z.union([z.literal(1), z.literal(2)]),
    clockStatus: z.enum(["idle", "running", "paused", "finished"]),
    clockStartedAt: z.string().trim().max(60).optional(),
    clockRemainingSec: z.number().int().min(0).max(3600),
    team1Score: z.number().int().min(0).max(99),
    team2Score: z.number().int().min(0).max(99),
    team1Half1: z.number().int().min(0).max(99),
    team1Half2: z.number().int().min(0).max(99),
    team2Half1: z.number().int().min(0).max(99),
    team2Half2: z.number().int().min(0).max(99),
    events: z.array(eventSchema).max(150),
    penaltiesActive: z.boolean(),
    penaltyKicks: z.array(penaltyKickSchema).max(60),
    team1Penalties: z.number().int().min(0).max(30),
    team2Penalties: z.number().int().min(0).max(30),
    winner: z.enum(["team1", "team2", "draw"]).optional(),
    bestDefender: z.string().trim().max(100).optional(),
    bestGoalkeeper: z.string().trim().max(100).optional(),
    summaryNote: z.string().trim().max(240).optional(),
    team1VerifiedPlayers: z.array(playerSchema).max(15),
    team2VerifiedPlayers: z.array(playerSchema).max(15),
    team1Playing: z.array(playerSchema).max(10),
    team2Playing: z.array(playerSchema).max(10),
  }),
});

export async function PUT(request: Request) {
  let scorer;
  try {
    scorer = await authenticatedScorer(request);
  } catch (error) {
    return authError(error);
  }

  try {
    const body = putFootballSchema.parse(await readJson(request, 120000));
    if (!canAccessDivision(scorer, body.division)) {
      return Response.json({ error: "Forbidden division" }, { status: 403 });
    }

    const lookup = await findScheduleMatchBySlug(
      body.division,
      body.sport,
      body.matchSlug
    );
    if (!lookup) {
      return Response.json({ error: "Match not found" }, { status: 404 });
    }
    if (!canAccessSport(scorer, lookup.sport)) {
      return Response.json({ error: "Forbidden sport" }, { status: 403 });
    }

    const matchKey = buildMatchKey(
      body.division,
      lookup.sport,
      lookup.matchSlug
    );
    const codeOk = await verifyMatchAccessCode(matchKey, body.code);
    if (!codeOk) {
      return Response.json(
        { error: "Invalid 6-digit match code." },
        { status: 403 }
      );
    }

    const now = new Date();
    const actor = scorer.email || scorer.uid;
    const col = await matchScores();

    const saved = await col.findOneAndUpdate(
      { matchKey },
      {
        $set: {
          matchKey,
          division: body.division,
          sport: lookup.sport,
          matchSlug: lookup.matchSlug,
          venue: body.venue || undefined,
          streamUrl: body.streamUrl,
          football: body.football,
          updatedAt: now,
          updatedBy: actor,
        },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true, returnDocument: "after" }
    );

    if (!saved) throw new Error("Missing saved match");
    const updated = await hydrateMatch(lookup, saved);

    return Response.json({ ok: true, match: updated });
  } catch (error) {
    if (validationError(error)) return badInput(error);
    return Response.json(
      { error: "Could not save Football match score" },
      { status: 503 }
    );
  }
}
