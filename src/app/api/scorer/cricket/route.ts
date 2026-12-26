import { z } from "zod";
import type { Document } from "mongodb";
import { authError } from "@/lib/firebase-admin";
import { readJson } from "@/lib/request-body";
import { badInput, validationError } from "@/lib/registration-helpers";
import { canAccessDivision, canAccessSport } from "@/lib/admin-access";
import { matchScores } from "@/lib/mongodb";
import {
  authenticatedScorer,
  buildMatchKey,
  cricketScoreUpdate,
  findScheduleMatchBySlug,
  verifyMatchAccessCode,
} from "@/lib/match-scoring-server";

export const runtime = "nodejs";

const playerSchema = z.object({
  name: z.string().trim().min(1).max(100),
  role: z.string().trim().max(80).default("Verified Cricket Player"),
  badge: z.string().trim().max(20).optional(),
  photoUrl: z.string().trim().max(1000).optional(),
  jerseyNumber: z.number().int().min(0).max(999).nullable().optional(),
});

const batterSchema = z.object({
  name: z.string().trim().min(1).max(100),
  runs: z.number().int().min(0).max(500),
  balls: z.number().int().min(0).max(500),
  fours: z.number().int().min(0).max(100),
  sixes: z.number().int().min(0).max(100),
  isOut: z.boolean(),
  dismissalText: z.string().trim().max(120).optional(),
});

const bowlerSchema = z.object({
  name: z.string().trim().min(1).max(100),
  legalBalls: z.number().int().min(0).max(300),
  runsConceded: z.number().int().min(0).max(500),
  wickets: z.number().int().min(0).max(15),
  wides: z.number().int().min(0).max(100),
  noBalls: z.number().int().min(0).max(100),
});

const fowSchema = z.object({
  wicketNo: z.number().int().min(1).max(15),
  runs: z.number().int().min(0).max(2000),
  overs: z.string().trim().min(1).max(12),
  batterName: z.string().trim().min(1).max(100),
});

const overSummarySchema = z.object({
  overNo: z.number().int().min(1).max(50),
  bowler: z.string().trim().min(1).max(100),
  runs: z.number().int().min(0).max(100),
  wickets: z.number().int().min(0).max(10),
  balls: z.array(z.string().trim().max(16)).max(30),
});

const inningsDetailsSchema = z.object({
  battingTeam: z.enum(["team1", "team2"]),
  runs: z.number().int().min(0).max(2000),
  wickets: z.number().int().min(0).max(15),
  legalBalls: z.number().int().min(0).max(600),
  extras: z.object({
    wide: z.number().int().min(0).max(200),
    noBall: z.number().int().min(0).max(200),
    bye: z.number().int().min(0).max(200).optional(),
    legBye: z.number().int().min(0).max(200).optional(),
    penalty: z.number().int().min(0).max(200).optional(),
  }),
  batters: z.array(batterSchema).max(15),
  bowlers: z.array(bowlerSchema).max(15),
  fallOfWickets: z.array(fowSchema).max(15).optional(),
  partnership: z
    .object({
      runs: z.number().int().min(0).max(2000),
      balls: z.number().int().min(0).max(600),
    })
    .optional(),
  oversLog: z.array(overSummarySchema).max(50).optional(),
  currentStriker: z.string().trim().max(100).optional(),
  currentNonStriker: z.string().trim().max(100).optional(),
  currentBowler: z.string().trim().max(100).optional(),
  recentBalls: z.array(z.string().trim().max(16)).max(30),
});

const putCricketSchema = z.object({
  division: z.enum(["boys", "girls"]),
  sport: z.string().trim().min(1).max(60),
  matchSlug: z.string().trim().min(1).max(160),
  code: z.string().trim().regex(/^\d{6}$/),
  venue: z.string().trim().max(80).optional(),
  streamUrl: z.string().trim().max(500).optional().default(""),
  save: z.object({
    revision: z.number().int().nonnegative(),
    editorId: z.uuid(),
    sequence: z.number().int().positive(),
    mutationId: z.uuid(),
  }).optional(),
  cricket: z.object({
    matchState: z.enum([
      "upcoming",
      "toss",
      "live",
      "innings_break",
      "completed",
    ]),
    stage: z.enum(["league", "semi_final", "final"]).optional(),
    isFinal: z.boolean().optional(),
    tossWinner: z.string().trim().max(80).optional(),
    tossDecision: z.enum(["bat", "bowl"]).optional(),
    totalOvers: z.number().int().min(1).max(50).optional(),
    maxOversPerBowler: z.number().int().min(1).max(20).optional(),
    powerplayOvers: z.number().int().min(0).max(20).optional(),
    bowlingPattern: z.array(z.number().int().min(1).max(20)).max(11).optional(),
    inningsNumber: z.union([z.literal(1), z.literal(2)]).optional(),
    freeHit: z.boolean().optional(),
    winnerSide: z.enum(["team1", "team2", "tie", "no_result"]).optional(),
    team1: z.object({
      runs: z.number().int().min(0).max(2000),
      wickets: z.number().int().min(0).max(15),
      overs: z.string().trim().min(1).max(12),
      yetToBat: z.boolean(),
    }),
    team2: z.object({
      runs: z.number().int().min(0).max(2000),
      wickets: z.number().int().min(0).max(15),
      overs: z.string().trim().min(1).max(12),
      yetToBat: z.boolean(),
    }),
    innings1: inningsDetailsSchema.optional(),
    innings2: inningsDetailsSchema.optional(),
    superOver: z
      .object({
        active: z.boolean(),
        team1Runs: z.number().int().min(0).max(200),
        team1Wickets: z.number().int().min(0).max(10),
        team1Balls: z.number().int().min(0).max(12),
        team2Runs: z.number().int().min(0).max(200),
        team2Wickets: z.number().int().min(0).max(10),
        team2Balls: z.number().int().min(0).max(12),
        winner: z.string().trim().max(80).optional(),
      })
      .optional(),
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
    team1VerifiedPlayers: z.array(playerSchema).max(20).optional(),
    team2VerifiedPlayers: z.array(playerSchema).max(20).optional(),
    team1Playing: z.array(playerSchema).max(15).optional(),
    team2Playing: z.array(playerSchema).max(15).optional(),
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
    const body = putCricketSchema.parse(await readJson(request, 250000));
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
    if (lookup.sport.trim().toUpperCase() !== "CRICKET") {
      return Response.json({ error: "Match is not a cricket fixture" }, { status: 400 });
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
    const save = body.save;
    if (!save) {
      return Response.json({ error: "Refresh the scorer to save with the current version." }, { status: 409 });
    }
    const col = await matchScores();
    const { revision } = save;
    // Existing matches start at revision zero. A newer snapshot from the same
    // editor can follow a write whose response was lost.
    const versions = revision === 0
      ? [{ cricketRevision: { $exists: false } }, { cricketRevision: 0 }]
      : [{ cricketRevision: revision }];
    const filter = { matchKey, $or: [...versions, {
          "cricketSave.editorId": save.editorId,
          "cricketSave.sequence": { $lt: save.sequence },
        }], "cricketSave.mutationId": { $ne: save.mutationId } };
    const update: Document[] = cricketScoreUpdate({
        matchKey,
        division: body.division,
        sport: lookup.sport,
        matchSlug: lookup.matchSlug,
        venue: body.venue || null,
        streamUrl: body.streamUrl,
        updatedAt: now,
        updatedBy: actor,
        cricketSave: save,
      }, body.cricket);
    update.push({ $set: { cricketRevision: { $add: [{ $ifNull: ["$cricketRevision", 0] }, 1] } } });
    let saved;
    try {
      saved = await col.findOneAndUpdate(filter, update, {
        upsert: revision === 0,
        returnDocument: "after",
        writeConcern: { w: "majority" },
      });
    } catch (error) {
      // The unique matchKey turns competing first writes into a conflict.
      if (!error || typeof error !== "object" || !("code" in error) || error.code !== 11000) throw error;
    }
    if (!saved) {
      const current = await col.findOne({ matchKey }, { readConcern: { level: "majority" } });
      if (current?.cricketSave?.mutationId === save.mutationId) {
        saved = current;
      } else {
        return Response.json({ error: "A newer score is already saved. Load it before making more changes." }, { status: 409 });
      }
    }
    return Response.json({ revision: saved.cricketRevision, updatedAt: saved.updatedAt });
  } catch (error) {
    if (validationError(error)) return badInput(error);
    return Response.json(
      { error: "Could not save cricket score" },
      { status: 503 }
    );
  }
}
