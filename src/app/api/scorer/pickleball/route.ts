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
  role: z.string().trim().max(80).default("Verified Pickleball Player"),
  badge: z.string().trim().max(20).optional(),
  photoUrl: z.string().trim().max(1000).optional(),
  jerseyNumber: z.number().int().min(0).max(999).nullable().optional(),
});

const gameSchema = z.object({
  gameNo: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  team1Points: z.number().int().min(0).max(99),
  team2Points: z.number().int().min(0).max(99),
  servingSide: z.enum(["team1", "team2"]),
  winner: z.enum(["pending", "team1", "team2"]),
});

const roundSchema = z.object({
  roundNo: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  format: z.enum(["Singles", "Doubles"]),
  status: z.enum(["pending", "live", "completed", "not_needed"]),
  winner: z.enum(["pending", "team1", "team2"]),
  team1Players: z.array(playerSchema).max(2),
  team2Players: z.array(playerSchema).max(2),
  games: z.array(gameSchema).min(1).max(3),
});

const putPickleballSchema = z.object({
  division: z.enum(["boys", "girls"]),
  sport: z.string().trim().min(1).max(60),
  matchSlug: z.string().trim().min(1).max(160),
  code: z.string().trim().regex(/^\d{6}$/),
  venue: z.string().trim().max(80).optional(),
  streamUrl: z.string().trim().max(500).optional().default(""),
  pickleball: z.object({
    matchState: z.enum(["upcoming", "toss", "live", "completed"]),
    isFinal: z.boolean().optional(),
    gamesPerRound: z.union([z.literal(1), z.literal(3)]),
    tossWinner: z.string().trim().max(80).optional(),
    tossDecision: z.enum(["serve", "receive", "side"]).optional(),
    team1VerifiedPlayers: z.array(playerSchema).max(8),
    team2VerifiedPlayers: z.array(playerSchema).max(8),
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
    const body = putPickleballSchema.parse(await readJson(request, 128000));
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

    // Enforce 1 Singles + 1 Doubles max per player (no player in both Round 1 & Round 3 Singles)
    const r1 = body.pickleball.rounds[0];
    const r3 = body.pickleball.rounds[2];
    if (r1 && r3) {
      for (const side of ["team1Players", "team2Players"] as const) {
        const s1Names = new Set(r1[side].map((p) => p.name));
        for (const p of r3[side]) {
          if (s1Names.has(p.name)) {
            return Response.json(
              {
                error: `${p.name} cannot play both Singles rounds (Round 1 & Round 3). Each player can play 1 Singles and 1 Doubles match.`,
              },
              { status: 400 }
            );
          }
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
          pickleball: body.pickleball,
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
      { error: "Could not save Pickleball score" },
      { status: 503 }
    );
  }
}
