import { z } from "zod";
import { authError } from "@/lib/firebase-admin";
import { readJson } from "@/lib/request-body";
import { badInput, validationError } from "@/lib/registration-helpers";
import {
  authenticatedFoodCoordinator,
  getFoodMenusForDate,
} from "@/lib/food-server";
import { foodMenus } from "@/lib/mongodb";

export const runtime = "nodejs";

const putMenuSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  meal: z.enum(["breakfast", "lunch", "dinner"]),
  items: z.array(z.string().trim().min(1).max(120)).max(40),
  timing: z.string().trim().max(80).optional().default(""),
  note: z.string().trim().max(240).optional().default(""),
});

export async function GET(request: Request) {
  try {
    await authenticatedFoodCoordinator(request);
  } catch (error) {
    return authError(error);
  }

  try {
    const { searchParams } = new URL(request.url);
    const date = searchParams.get("date") || "2026-12-24";
    const menus = await getFoodMenusForDate(date);
    return Response.json(
      { menus },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return Response.json(
      { error: "Could not load food menu" },
      { status: 503 }
    );
  }
}

export async function PUT(request: Request) {
  let coordinator;
  try {
    // Only Main Food Coordinators (and Root Admins) can edit the menu
    coordinator = await authenticatedFoodCoordinator(request, true);
  } catch (error) {
    return authError(error);
  }

  try {
    const body = putMenuSchema.parse(await readJson(request, 16384));
    const col = await foodMenus();
    const now = new Date();
    const actor = coordinator.email || coordinator.uid;

    await col.updateOne(
      { date: body.date, meal: body.meal },
      {
        $set: {
          date: body.date,
          meal: body.meal,
          items: body.items,
          timing: body.timing,
          note: body.note,
          updatedAt: now,
          updatedBy: actor,
        },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true }
    );

    const menus = await getFoodMenusForDate(body.date);
    return Response.json({ menus });
  } catch (error) {
    if (validationError(error)) return badInput(error);
    return Response.json(
      { error: "Could not save food menu" },
      { status: 503 }
    );
  }
}
