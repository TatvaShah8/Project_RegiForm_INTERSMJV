import { z } from "zod";
import { authError } from "@/lib/firebase-admin";
import { readJson } from "@/lib/request-body";
import { badInput, validationError } from "@/lib/registration-helpers";
import { authenticatedCommandUser } from "@/lib/admin-access-server";
import { matchScores } from "@/lib/mongodb";
import { getLiveSchedule } from "@/lib/schedule-server";
import {
  buildMatchSlug,
  parseVsTeams,
} from "@/lib/match-scoring";
import {
  buildMatchKey,
  findScheduleMatchBySlug,
  generateMatchAccessCode,
  getMatchAccessCode,
} from "@/lib/match-scoring-server";
import type { DivisionScope } from "@/lib/admin-access";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    await authenticatedCommandUser(request, "manage_scoring");
  } catch (error) {
    return authError(error);
  }

  const { searchParams } = new URL(request.url);
  const listParam = searchParams.get("list");
  if (listParam === "day1" || listParam === "day2" || listParam === "day3") {
    const dayIndex = listParam === "day2" ? 1 : listParam === "day3" ? 2 : 0;
    const [boysSched, girlsSched, col] = await Promise.all([
      getLiveSchedule("boys"),
      getLiveSchedule("girls"),
      matchScores(),
    ]);
    const codeDocs = await col
      .find(
        { accessCode: { $type: "string" } },
        { projection: { matchKey: 1, accessCode: 1 } }
      )
      .toArray();
    const codeMap = new Map<string, string>(
      codeDocs.map((d) => [String(d.matchKey), String(d.accessCode)])
    );

    const items: Array<{
      division: "boys" | "girls";
      sport: string;
      matchNo: string;
      time: string;
      teams: string;
      matchSlug: string;
      code: string | null;
    }> = [];

    for (const sched of [boysSched, girlsSched]) {
      const targetDay = sched.days[dayIndex];
      if (!targetDay) continue;
      for (const sport of targetDay.sports) {
        for (const m of sport.matches) {
          for (const p of m.pairings) {
            const parsed = parseVsTeams(p.label);
            if (!parsed) continue;
            const matchSlug = buildMatchSlug(parsed.team1, parsed.team2, m.no);
            const matchKey = buildMatchKey(sched.division, sport.name, matchSlug);
            items.push({
              division: sched.division,
              sport: sport.name,
              matchNo: String(m.no),
              time: m.time,
              teams: `${parsed.team1} vs ${parsed.team2}`,
              matchSlug,
              code: codeMap.get(matchKey) ?? null,
            });
          }
        }
      }
    }
    return Response.json({ items }, { headers: { "Cache-Control": "no-store" } });
  }

  const division = searchParams.get("division");
  const sport = searchParams.get("sport") || "";
  const matchSlug = searchParams.get("matchSlug") || "";

  if (division !== "boys" && division !== "girls") {
    return Response.json({ error: "Invalid division" }, { status: 400 });
  }

  const matchKey = buildMatchKey(division as DivisionScope, sport, matchSlug);
  const info = await getMatchAccessCode(matchKey);
  return Response.json(info, { headers: { "Cache-Control": "no-store" } });
}

const generateSchema = z.object({
  division: z.enum(["boys", "girls"]),
  sport: z.string().trim().min(1).max(60),
  matchSlug: z.string().trim().min(1).max(160),
});

export async function POST(request: Request) {
  let access;
  try {
    access = (await authenticatedCommandUser(request, "manage_scoring")).access;
  } catch (error) {
    return authError(error);
  }

  try {
    const body = generateSchema.parse(await readJson(request, 4096));
    const lookup = await findScheduleMatchBySlug(
      body.division,
      body.sport,
      body.matchSlug
    );
    if (!lookup) {
      return Response.json({ error: "Match not found" }, { status: 404 });
    }

    const generated = await generateMatchAccessCode(
      body.division,
      lookup.sport,
      lookup.matchSlug,
      access.email || access.uid
    );
    return Response.json(generated, { status: 201 });
  } catch (error) {
    if (validationError(error)) return badInput(error);
    return Response.json(
      { error: "Could not generate match code" },
      { status: 503 }
    );
  }
}
