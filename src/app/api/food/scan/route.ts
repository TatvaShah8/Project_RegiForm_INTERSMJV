import { z } from "zod";
import { authError } from "@/lib/firebase-admin";
import { readJson } from "@/lib/request-body";
import { badInput, validationError } from "@/lib/registration-helpers";
import {
  authenticatedFoodCoordinator,
  getFoodRosterCached,
  getMealCountsForDate,
  normalizePassId,
} from "@/lib/food-server";
import { foodLogs } from "@/lib/mongodb";
import type { FoodScanResponse } from "@/lib/food-types";

export const runtime = "nodejs";

const scanSchema = z.object({
  passId: z.string().trim().min(1).max(200),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  meal: z.enum(["breakfast", "lunch", "dinner"]),
});

function extractPassCandidate(raw: string): string {
  const trimmed = raw.trim();
  const passMatch = trimmed.match(/\/pass\/([^/?#]+)/i);
  if (passMatch?.[1]) return normalizePassId(decodeURIComponent(passMatch[1]));
  return normalizePassId(trimmed);
}

export async function POST(request: Request) {
  let coordinator;
  try {
    coordinator = await authenticatedFoodCoordinator(request);
  } catch (error) {
    return authError(error);
  }

  try {
    const body = scanSchema.parse(await readJson(request, 4096));
    const candidate = extractPassCandidate(body.passId);

    // 1. Fast in-memory lookup (zero Supabase calls!)
    let roster = await getFoodRosterCached(false);
    let participant =
      roster.byPassId.get(candidate) ||
      roster.byGrNo.get(body.passId.trim().toUpperCase());

    // If not found, refresh roster once in case a participant was just added
    if (!participant) {
      roster = await getFoodRosterCached(true);
      participant =
        roster.byPassId.get(candidate) ||
        roster.byGrNo.get(body.passId.trim().toUpperCase());
    }

    if (!participant) {
      const payload: FoodScanResponse = {
        outcome: "invalid",
        message: "Pass not found or registration is not completed.",
      };
      return Response.json(payload, { status: 404 });
    }

    const col = await foodLogs();
    const now = new Date();

    try {
      await col.insertOne({
        passId: participant.passId,
        grNo: participant.grNo || undefined,
        name: participant.name,
        branch: participant.branch,
        gender: participant.gender,
        category: participant.category,
        photoUrl: participant.photoUrl || undefined,
        date: body.date,
        meal: body.meal,
        scannedAt: now,
        scannedBy: coordinator.email || coordinator.uid,
        scannedByName: coordinator.name,
      });

      const mealCounts = await getMealCountsForDate(body.date);
      const payload: FoodScanResponse = {
        outcome: "granted",
        message: `Plate granted for ${body.meal}.`,
        participant,
        mealCounts,
      };
      return Response.json(payload, { status: 201 });
    } catch (err: unknown) {
      const mongoErr = err as { code?: number };
      if (mongoErr?.code === 11000) {
        const existing = await col.findOne({
          passId: participant.passId,
          date: body.date,
          meal: body.meal,
        });
        const mealCounts = await getMealCountsForDate(body.date);
        const payload: FoodScanResponse = {
          outcome: "already_scanned",
          message: `Already scanned for ${body.meal} on ${body.date}. Only 1 plate per meal is allowed.`,
          participant,
          existingLog: existing
            ? {
                scannedAt:
                  existing.scannedAt instanceof Date
                    ? existing.scannedAt.toISOString()
                    : String(existing.scannedAt || ""),
                scannedBy: String(existing.scannedBy || ""),
                scannedByName:
                  typeof existing.scannedByName === "string"
                    ? existing.scannedByName
                    : undefined,
              }
            : undefined,
          mealCounts,
        };
        return Response.json(payload, { status: 409 });
      }
      throw err;
    }
  } catch (error) {
    if (validationError(error)) return badInput(error);
    return Response.json(
      { error: "Could not record meal scan" },
      { status: 503 }
    );
  }
}
