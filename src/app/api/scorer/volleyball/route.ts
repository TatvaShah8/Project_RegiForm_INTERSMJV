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
  role: z.string().trim().max(80).default("Verified Volleyball Player"),
  badge: z.string().trim().max(20).optional(),
  photoUrl: z.string().trim().max(1000).optional(),
  jerseyNumber: z.number().int().min(0).max(999).nullable().optional(),
});

const setSchema = z.object({
  setNo: z.union([
    z.literal(1),
    z.literal(2),
    z.literal(3),
    z.literal(4),
    z.literal(5),
  ]),
  status: z.enum(["pending", "live", "completed", "not_needed"]),
  team1Points: z.number().int().min(0).max(99),
  team2Points: z.number().int().min(0).max(99),
  servingSide: z.enum(["team1", "team2"]),
  team1TimeoutUsed: z.boolean().optional(),
  team2TimeoutUsed: z.boolean().optional(),
  winner: z.enum(["pending", "team1", "team2"]),
  team1Playing: z.array(playerSchema).max(6),
  team2Playing: z.array(playerSchema).max(6),
});

const putVolleyballSchema = z.object({
  division: z.enum(["boys", "girls"]),
  sport: z.string().trim().min(1).max(60),
  matchSlug: z.string().trim().min(1).max(160),
  code: z.string().trim().regex(/^\d{6}$/),
  venue: z.string().trim().max(80).optional(),
  streamUrl: z.string().trim().max(500).optional().default(""),
  volleyball: z.object({
    matchState: z.enum(["upcoming", "toss", "live", "completed"]),
    isFinal: z.boolean(),
    maxSets: z.union([z.literal(3), z.literal(5)]),
    targetPoints: z.union([z.literal(15), z.literal(25)]),
    tossWinner: z.string().trim().max(80).optional(),
    tossDecision: z.enum(["serve", "receive", "side"]).optional(),
    team1VerifiedPlayers: z.array(playerSchema).max(12),
    team2VerifiedPlayers: z.array(playerSchema).max(12),
    sets: z.array(setSchema).min(3).max(5),
    summaryNote: z.string().trim().max(200).optional(),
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
    const body = putVolleyballSchema.parse(await readJson(request, 128000));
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
          volleyball: body.volleyball,
          updatedAt: now,
          updatedBy: actor,
        },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true, returnDocument: "after" }
    );

    if (!saved) throw new Error("Missing saved match");
    const updated = await hydrateMatch(lookup, saved);
    return Response.json({ match: updated });
  } catch (error) {
    if (validationError(error)) return badInput(error);
    return Response.json(
      { error: "Could not save Volleyball score" },
      { status: 503 }
    );
  }
}
