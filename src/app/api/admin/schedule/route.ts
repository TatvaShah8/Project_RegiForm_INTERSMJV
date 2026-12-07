import { z } from "zod";
import { authError } from "@/lib/firebase-admin";
import { readJson } from "@/lib/request-body";
import { badInput, validationError } from "@/lib/registration-helpers";
import { authenticatedCommandUser } from "@/lib/admin-access-server";
import {
  getLiveSchedule,
  mergeScopedScheduleChanges,
  resetLiveSchedule,
  saveLiveSchedule,
} from "@/lib/schedule-server";
import { canAccessDivision, type DivisionScope } from "@/lib/admin-access";
import type { ScheduleDay } from "@/lib/schedule";

export const runtime = "nodejs";

const pairingSchema = z.object({
  label: z.string().trim().min(1).max(160),
});

const matchSchema = z.object({
  no: z.string().trim().min(1).max(20),
  time: z.string().trim().min(1).max(60),
  venue: z.string().trim().max(80).optional(),
  status: z.enum(["scheduled", "live", "completed", "delayed"]).optional(),
  pairings: z.array(pairingSchema).min(1).max(16),
});

const sportSchema = z.object({
  name: z.string().trim().min(1).max(60),
  emoji: z.string().trim().min(1).max(12),
  matches: z.array(matchSchema).max(50),
});

const daySchema = z.object({
  day: z.string().trim().min(1).max(30),
  date: z.string().trim().min(1).max(40),
  label: z.string().trim().min(1).max(80),
  sports: z.array(sportSchema).max(30),
});

const putScheduleSchema = z.object({
  division: z.enum(["boys", "girls"]),
  action: z.enum(["save", "reset"]).default("save"),
  days: z.array(daySchema).max(10).optional(),
});

export async function GET(request: Request) {
  let access;
  try {
    access = (await authenticatedCommandUser(request, "edit_schedule")).access;
  } catch (error) {
    return authError(error);
  }

  const { searchParams } = new URL(request.url);
  const division: DivisionScope =
    searchParams.get("division") === "girls" ? "girls" : "boys";

  if (!canAccessDivision(access, division)) {
    return Response.json(
      { error: "You do not have access to this division schedule." },
      { status: 403 }
    );
  }

  const schedule = await getLiveSchedule(division);
  return Response.json(schedule, {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function PUT(request: Request) {
  let access;
  try {
    access = (await authenticatedCommandUser(request, "edit_schedule")).access;
  } catch (error) {
    return authError(error);
  }

  try {
    const body = putScheduleSchema.parse(await readJson(request, 250000));
    if (!canAccessDivision(access, body.division)) {
      return Response.json(
        { error: "You do not have access to modify this division." },
        { status: 403 }
      );
    }

    if (body.action === "reset") {
      if (!access.isRoot && access.scope.sports.length > 0) {
        return Response.json(
          { error: "Only full-access schedule admins can reset the entire division." },
          { status: 403 }
        );
      }
      const reset = await resetLiveSchedule(
        body.division,
        access.email || access.uid
      );
      return Response.json(reset);
    }

    if (!body.days || body.days.length === 0) {
      return Response.json(
        { error: "Schedule days are required." },
        { status: 400 }
      );
    }

    const current = await getLiveSchedule(body.division);
    const mergedDays = mergeScopedScheduleChanges(
      current.days,
      body.days as ScheduleDay[],
      access,
      body.division
    );

    const saved = await saveLiveSchedule(
      body.division,
      mergedDays,
      access.email || access.uid
    );
    return Response.json(saved);
  } catch (error) {
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }
    if (validationError(error)) return badInput(error);
    return Response.json(
      { error: "Could not save schedule" },
      { status: 503 }
    );
  }
}
