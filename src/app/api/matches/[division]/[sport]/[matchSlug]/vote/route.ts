import { z } from "zod";
import { readJson } from "@/lib/request-body";
import { badInput, validationError } from "@/lib/registration-helpers";
import { matchScores } from "@/lib/mongodb";
import {
  buildMatchKey,
  findScheduleMatchBySlug,
} from "@/lib/match-scoring-server";
import type { DivisionScope } from "@/lib/admin-access";

export const runtime = "nodejs";

const voteSchema = z.object({
  team: z.enum(["team1", "team2"]),
});

export async function POST(
  request: Request,
  context: {
    params: Promise<{ division: string; sport: string; matchSlug: string }>;
  }
) {
  const { division, sport, matchSlug } = await context.params;
  if (division !== "boys" && division !== "girls") {
    return Response.json({ error: "Invalid division" }, { status: 404 });
  }

  try {
    const body = voteSchema.parse(await readJson(request, 2048));
    const lookup = await findScheduleMatchBySlug(
      division as DivisionScope,
      sport,
      matchSlug
    );
    if (!lookup) {
      return Response.json({ error: "Match not found" }, { status: 404 });
    }

    const matchKey = buildMatchKey(
      division as DivisionScope,
      lookup.sport,
      lookup.matchSlug
    );
    const incField =
      body.team === "team1"
        ? "cricket.poll.team1Votes"
        : "cricket.poll.team2Votes";

    const col = await matchScores();
    const now = new Date();
    const result = await col.findOneAndUpdate(
      { matchKey },
      {
        $inc: { [incField]: 1 },
        $setOnInsert: {
          matchKey,
          division,
          sport: lookup.sport,
          matchSlug: lookup.matchSlug,
          createdAt: now,
        },
        $set: { updatedAt: now },
      },
      { upsert: true, returnDocument: "after" }
    );

    const poll = result?.cricket?.poll ?? {
      team1Votes: body.team === "team1" ? 1 : 0,
      team2Votes: body.team === "team2" ? 1 : 0,
    };

    return Response.json({
      poll: {
        team1Votes: Number(poll.team1Votes ?? 0),
        team2Votes: Number(poll.team2Votes ?? 0),
      },
    });
  } catch (error) {
    if (validationError(error)) return badInput(error);
    return Response.json(
      { error: "Could not record vote" },
      { status: 503 }
    );
  }
}
