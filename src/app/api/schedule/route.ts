import { getLiveSchedule } from "@/lib/schedule-server";
import type { DivisionScope } from "@/lib/admin-access";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawDivision = searchParams.get("division");
  const division: DivisionScope = rawDivision === "girls" ? "girls" : "boys";

  const result = await getLiveSchedule(division);
  return Response.json(result, {
    headers: { "Cache-Control": "no-store" },
  });
}
