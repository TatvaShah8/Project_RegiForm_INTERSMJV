import { z } from "zod";
import { authError } from "@/lib/firebase-admin";
import { readJson } from "@/lib/request-body";
import { badInput, validationError } from "@/lib/registration-helpers";
import { canAccessDivision, canAccessSport } from "@/lib/admin-access";
import {
  authenticatedScorer,
  buildMatchKey,
  getMatchCenterData,
  verifyMatchAccessCode,
} from "@/lib/match-scoring-server";

export const runtime = "nodejs";

const verifySchema = z.object({
  division: z.enum(["boys", "girls"]),
  sport: z.string().trim().min(1).max(60),
  matchSlug: z.string().trim().min(1).max(160),
  code: z.string().trim().regex(/^\d{6}$/, "Enter a valid 6-digit code"),
});

export async function POST(request: Request) {
  let scorer;
  try {
    scorer = await authenticatedScorer(request);
  } catch (error) {
    return authError(error);
  }

  try {
    const body = verifySchema.parse(await readJson(request, 4096));
    if (!canAccessDivision(scorer, body.division)) {
      return Response.json(
        { error: "You do not have scoring access for this division." },
        { status: 403 }
      );
    }

    const match = await getMatchCenterData(
      body.division,
      body.sport,
      body.matchSlug
    );
    if (!match) {
      return Response.json({ error: "Match not found" }, { status: 404 });
    }
    if (!canAccessSport(scorer, match.sport)) {
      return Response.json(
        { error: "You do not have scoring access for this sport." },
        { status: 403 }
      );
    }

    const matchKey = buildMatchKey(body.division, match.sport, match.matchSlug);
    const valid = await verifyMatchAccessCode(matchKey, body.code);
    if (!valid) {
      return Response.json(
        { error: "Invalid 6-digit match code. Ask the web team for the active code." },
        { status: 403 }
      );
    }

    return Response.json({ valid: true, match });
  } catch (error) {
    if (validationError(error)) return badInput(error);
    return Response.json(
      { error: "Could not verify match code" },
      { status: 503 }
    );
  }
}
