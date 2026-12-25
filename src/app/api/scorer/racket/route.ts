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
  role: z.string().trim().max(80).default("Verified Player"),
  badge: z.string().trim().max(20).optional(),
  photoUrl: z.string().trim().max(1000).optional(),
  jerseyNumber: z.number().int().min(0).max(999).nullable().optional(),
});

const setSchema = z.object({
  setNo: z.number().int().min(1).max(9),
  gameNo: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  subSetNo: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  format: z.enum(["Singles", "Doubles"]),
  status: z.enum(["pending", "live", "completed", "not_needed"]),
  team1Points: z.number().int().min(0).max(99),
  team2Points: z.number().int().min(0).max(99),
  initialServingSide: z.enum(["team1", "team2"]).optional(),
  servingSide: z.enum(["team1", "team2"]),
  winner: z.enum(["pending", "team1", "team2"]),
  team1Players: z.array(playerSchema).max(2),
  team2Players: z.array(playerSchema).max(2),
});

const putRacketSchema = z.object({
  division: z.enum(["boys", "girls"]),
  sport: z.string().trim().min(1).max(60),
  matchSlug: z.string().trim().min(1).max(160),
  code: z.string().trim().regex(/^\d{6}$/),
  venue: z.string().trim().max(80).optional(),
  streamUrl: z.string().trim().max(500).optional().default(""),
  racket: z.object({
    matchState: z.enum(["upcoming", "toss", "live", "completed"]),
    tossWinner: z.string().trim().max(80).optional(),
    tossDecision: z.enum(["serve", "receive", "side"]).optional(),
    team1VerifiedPlayers: z.array(playerSchema).max(8),
    team2VerifiedPlayers: z.array(playerSchema).max(8),
    sets: z.array(setSchema).min(3).max(9),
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
    const body = putRacketSchema.parse(await readJson(request, 128000));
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

    const upperSport = lookup.sport.trim().toUpperCase();
    if (upperSport !== "TABLE TENNIS" && upperSport !== "BADMINTON") {
      return Response.json({ error: "Unsupported racket sport" }, { status: 400 });
    }

    if (upperSport === "BADMINTON") {
      const s1 = body.racket.sets[0];
      const s3 = body.racket.sets[2];
      if (s1 && s3) {
        for (const side of ["team1Players", "team2Players"] as const) {
          const s1Names = new Set(s1[side].map((p) => p.name));
          for (const p of s3[side]) {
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

    const field = upperSport === "TABLE TENNIS" ? "tableTennis" : "badminton";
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
          [field]: body.racket,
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
      { error: "Could not save score" },
      { status: 503 }
    );
  }
}
