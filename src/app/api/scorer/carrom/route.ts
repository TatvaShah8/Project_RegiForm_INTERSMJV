import { z } from "zod";
import { authError } from "@/lib/firebase-admin";
import { readJson } from "@/lib/request-body";
import { badInput, validationError } from "@/lib/registration-helpers";
import { canAccessDivision, canAccessSport } from "@/lib/admin-access";
import { matchScores } from "@/lib/mongodb";
import { countPlayerCarromRounds } from "@/lib/match-scoring";
import {
  authenticatedScorer,
  buildMatchKey,
  findScheduleMatchBySlug,
  getMatchCenterData,
  verifyMatchAccessCode,
} from "@/lib/match-scoring-server";

export const runtime = "nodejs";

const playerSchema = z.object({
  name: z.string().trim().min(1).max(100),
  role: z.string().trim().max(80).default("Verified Carrom Player"),
  badge: z.string().trim().max(20).optional(),
  photoUrl: z.string().trim().max(1000).optional(),
  jerseyNumber: z.number().int().min(0).max(999).nullable().optional(),
});

const roundSchema = z.object({
  roundNo: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  format: z.enum(["Singles", "Doubles"]),
  status: z.enum(["pending", "live", "completed", "not_needed"]),
  winner: z.enum(["pending", "team1", "team2"]),
  team1Score: z.number().int().min(0).max(200).optional(),
  team2Score: z.number().int().min(0).max(200).optional(),
  team1Players: z.array(playerSchema).max(2),
  team2Players: z.array(playerSchema).max(2),
  clockStatus: z.enum(["idle", "running", "paused", "finished"]),
  clockDurationSec: z.number().int().min(60).max(3600).default(600),
  clockStartedAt: z.string().trim().max(60).optional(),
  clockRemainingSec: z.number().int().min(0).max(3600).optional(),
});

const putCarromSchema = z.object({
  division: z.enum(["boys", "girls"]),
  sport: z.string().trim().min(1).max(60),
  matchSlug: z.string().trim().min(1).max(160),
  code: z.string().trim().regex(/^\d{6}$/),
  venue: z.string().trim().max(80).optional(),
  streamUrl: z.string().trim().max(500).optional().default(""),
  carrom: z.object({
    matchState: z.enum(["upcoming", "toss", "live", "completed"]),
    tossWinner: z.string().trim().max(80).optional(),
    tossDecision: z.string().trim().max(60).optional(),
    team1VerifiedPlayers: z.array(playerSchema).max(10),
    team2VerifiedPlayers: z.array(playerSchema).max(10),
    rounds: z.array(roundSchema).length(3),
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
    const body = putCarromSchema.parse(await readJson(request, 128000));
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

    // Enforce max 2 rounds per player on the server
    for (const side of ["team1", "team2"] as const) {
      const key = side === "team1" ? "team1Players" : "team2Players";
      const names = new Set(body.carrom.rounds.flatMap((r) => r[key].map((p) => p.name)));
      for (const name of names) {
        if (countPlayerCarromRounds(body.carrom.rounds, side, name) > 2) {
          return Response.json(
            { error: `${name} cannot play more than 2 rounds in a Carrom match.` },
            { status: 400 }
          );
        }
      }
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
          carrom: body.carrom,
          updatedAt: now,
          updatedBy: actor,
        },
        $setOnInsert: { createdAt: now },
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
      { error: "Could not save Carrom score" },
      { status: 503 }
    );
  }
}
