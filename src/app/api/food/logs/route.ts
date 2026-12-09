import { authError } from "@/lib/firebase-admin";
import {
  authenticatedFoodCoordinator,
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
    const meal: MealType | null =
      mealParam === "breakfast" ||
      mealParam === "lunch" ||
      mealParam === "dinner"
        ? mealParam
        : null;

    const query: Record<string, unknown> = { date };
    if (meal) query.meal = meal;

    const [logs, mealCounts] = await Promise.all([
      (await foodLogs())
        .find(query, { projection: { _id: 0 } })
        .sort({ scannedAt: -1 })
        .limit(100)
        .toArray(),
      getMealCountsForDate(date),
    ]);

    return Response.json(
      {
        logs: logs.map((l) => ({
          ...l,
          scannedAt:
            l.scannedAt instanceof Date
              ? l.scannedAt.toISOString()
              : String(l.scannedAt || ""),
        })),
        mealCounts,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return Response.json(
      { error: "Could not load food logs" },
      { status: 503 }
    );
  }
}
