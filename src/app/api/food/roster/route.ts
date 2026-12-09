import { authError } from "@/lib/firebase-admin";
import {
  authenticatedFoodCoordinator,
  getFoodRosterCached,
  getMealCountsForDate,
} from "@/lib/food-server";
import { foodLogs } from "@/lib/mongodb";
import type { MealType } from "@/lib/food-types";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    await authenticatedFoodCoordinator(request);
  } catch (error) {
    return authError(error);
  }

  try {
    const { searchParams } = new URL(request.url);
    const date = searchParams.get("date") || "2026-12-24";
    const mealParam = searchParams.get("meal");
    const meal: MealType =
      mealParam === "lunch" || mealParam === "dinner" ? mealParam : "breakfast";
    const refresh = searchParams.get("refresh") === "1";

    const [roster, scannedDocs, mealCounts] = await Promise.all([
      getFoodRosterCached(refresh),
      (await foodLogs())
        .find({ date, meal }, { projection: { _id: 0, passId: 1 } })
        .toArray(),
      getMealCountsForDate(date),
    ]);

    return Response.json(
      {
        entries: roster.entries,
        loadedAt: roster.loadedAt,
        scannedPassIds: scannedDocs.map((d) => String(d.passId)),
        mealCounts,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return Response.json(
      { error: "Could not load food roster" },
      { status: 503 }
    );
  }
}
