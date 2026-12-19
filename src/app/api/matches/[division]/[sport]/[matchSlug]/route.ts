import { getMatchCenterData } from "@/lib/match-scoring-server";
import type { DivisionScope } from "@/lib/admin-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: {
    params: Promise<{ division: string; sport: string; matchSlug: string }>;
  }
) {
  const { division, sport, matchSlug } = await context.params;
  if (division !== "boys" && division !== "girls") {
    return Response.json({ error: "Invalid division" }, { status: 404 });
  }

  const match = await getMatchCenterData(
    division as DivisionScope,
    sport,
    matchSlug
  );
  if (!match) {
    return Response.json({ error: "Match not found" }, { status: 404 });
  }

  return Response.json(
    { match },
    { headers: { "Cache-Control": "no-store" } }
  );
}
