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
  role: z.string().trim().max(80).default("Verified Kho-Kho Player"),
  badge: z.string().trim().max(20).optional(),
  photoUrl: z.string().trim().max(1000).optional(),
  jerseyNumber: z.number().int().min(0).max(999).nullable().optional(),
});

const turnSchema = z.object({
  turnNo: z.union([z.literal(1), z.literal(2)]),
  chasingTeam: z.enum(["team1", "team2"]),
  status: z.enum(["pending", "live", "completed"]),
  points: z.number().int().min(0).max(99),
  clockStatus: z.enum(["idle", "running", "paused", "finished"]),
  clockDurationSec: z.number().int().min(60).max(1800).default(540),
  clockStartedAt: z.string().trim().max(60).optional(),
  clockRemainingSec: z.number().int().min(0).max(1800).optional(),
});

const putKhoKhoSchema = z.object({
  division: z.enum(["boys", "girls"]),
  sport: z.string().trim().min(1).max(60),
  matchSlug: z.string().trim().min(1).max(160),
  code: z.string().trim().regex(/^\d{6}$/),
  venue: z.string().trim().max(80).optional(),
  streamUrl: z.string().trim().max(500).optional().default(""),
  khoKho: z.object({
    matchState: z.enum(["upcoming", "toss", "live", "completed"]),
    tossWinner: z.string().trim().max(80).optional(),
    tossDecision: z.enum(["chase", "defend"]).optional(),
    team1VerifiedPlayers: z.array(playerSchema).max(14),
    team2VerifiedPlayers: z.array(playerSchema).max(14),
    team1Playing: z.array(playerSchema).max(9),
    team2Playing: z.array(playerSchema).max(9),
    turns: z.array(turnSchema).length(2),
    winnerSide: z.enum(["team1", "team2", "tie"]).optional(),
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
    const body = putKhoKhoSchema.parse(await readJson(request, 128000));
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
          khoKho: body.khoKho,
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
      { error: "Could not save Kho-Kho score" },
      { status: 503 }
    );
  }
}
