import { z } from "zod";
import { authError } from "@/lib/firebase-admin";
import { readJson } from "@/lib/request-body";
import { badInput, validationError } from "@/lib/registration-helpers";
import { canAccessDivision, canAccessSport } from "@/lib/admin-access";
import {
  authenticatedScorer,
  buildMatchKey,
  findScheduleMatchBySlug,
  lookupSportPlayerPass,
  verifyMatchAccessCode,
  verifySportPlayerPass,
} from "@/lib/match-scoring-server";

export const runtime = "nodejs";

const verifyPlayerSchema = z.object({
  division: z.enum(["boys", "girls"]),
  sport: z.string().trim().min(1).max(60),
  matchSlug: z.string().trim().min(1).max(160),
  code: z.string().trim().regex(/^\d{6}$/),
  team: z.enum(["team1", "team2"]),
  passId: z.string().trim().min(1).max(200),
  preview: z.boolean().optional(),
});

export async function POST(request: Request) {
  let scorer;
  try {
    scorer = await authenticatedScorer(request);
  } catch (error) {
    return authError(error);
  }

  try {
    const body = verifyPlayerSchema.parse(await readJson(request, 4096));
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
        { error: "Invalid or expired 6-digit match code." },
        { status: 403 }
      );
    }

    const teamName =
      body.team === "team1" ? lookup.team1Name : lookup.team2Name;

    if (body.preview) {
      const preview = await lookupSportPlayerPass(
        body.passId,
        teamName,
        body.division,
        lookup.sport
      );
      if (!preview.ok) {
        return Response.json({ ok: false, error: preview.error }, { status: 400 });
      }
      return Response.json(preview);
    }

    const result = await verifySportPlayerPass(
      body.passId,
      teamName,
      body.division,
      lookup.sport
    );

    if (!result.ok) {
      return Response.json({ ok: false, error: result.error }, { status: 400 });
    }

    return Response.json({ ok: true, player: result.player });
  } catch (error) {
    if (validationError(error)) return badInput(error);
    return Response.json(
      { error: "Could not verify player pass" },
      { status: 503 }
    );
  }
}
