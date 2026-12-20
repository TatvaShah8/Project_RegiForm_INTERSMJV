import { z } from "zod";
import { authError } from "@/lib/firebase-admin";
import { readJson } from "@/lib/request-body";
import { badInput, validationError } from "@/lib/registration-helpers";
import { logisticsLogs } from "@/lib/mongodb";
import {
  authenticatedLogisticsCoordinator,
  lookupParticipantForLogistics,
  todayIstDateString,
} from "@/lib/logistics-server";
import { TRANSPORT_ROUTES } from "@/lib/logistics-types";

export const runtime = "nodejs";

const scanSchema = z.object({
  passId: z.string().trim().min(1).max(240),
  mode: z.enum(["transportation", "accommodation"]),
  direction: z.enum(["morning", "evening"]).optional(),
  route: z.string().trim().max(120).optional(),
  busNumber: z.number().int().min(1).max(12).optional(),
  accommodationAction: z.enum(["checkin", "checkout"]).optional(),
  previewOnly: z.boolean().optional().default(false),
});

export async function GET(request: Request) {
  let coordinator;
  try {
    coordinator = await authenticatedLogisticsCoordinator(request);
  } catch (error) {
    return authError(error);
  }

  try {
    const url = new URL(request.url);
    const date = url.searchParams.get("date") || todayIstDateString();
    const mode = url.searchParams.get("mode");
    const busParam = url.searchParams.get("busNumber");
    const route = url.searchParams.get("route");

    const filter: Record<string, unknown> = { date };
    if (mode === "transportation" || mode === "accommodation") {
      filter.mode = mode;
    }
    if (busParam && /^\d+$/.test(busParam)) {
      filter.busNumber = Number(busParam);
    }
    if (route) {
      filter.route = route;
    }
    // Volunteers only see their own scans; Heads see all scans
    if (coordinator.level !== "head") {
      filter.scannedByUid = coordinator.uid;
    }

    const col = await logisticsLogs();
    const docs = await col
      .find(filter)
      .sort({ scannedAt: -1 })
      .limit(200)
      .toArray();

    const logs = docs.map((d) => ({
      id: String(d._id),
      date: String(d.date ?? date),
      mode: d.mode,
      direction: d.direction,
      route: d.route,
      busNumber: d.busNumber,
      accommodationAction: d.accommodationAction,
      passId: String(d.passId ?? ""),
      studentName: String(d.studentName ?? ""),
      grNo: String(d.grNo ?? ""),
      branch: String(d.branch ?? ""),
      gender: String(d.gender ?? ""),
      role: String(d.role ?? ""),
      photoUrl: typeof d.photoUrl === "string" ? d.photoUrl : null,
      scannedAt:
        d.scannedAt instanceof Date
          ? d.scannedAt.toISOString()
          : String(d.scannedAt ?? ""),
      scannedByEmail: String(d.scannedByEmail ?? ""),
      scannedByName: String(d.scannedByName ?? ""),
    }));

    return Response.json(
      { date, logs },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return Response.json(
      { error: "Could not load attendance logs" },
      { status: 503 }
    );
  }
}

export async function POST(request: Request) {
  let coordinator;
  try {
    coordinator = await authenticatedLogisticsCoordinator(request);
  } catch (error) {
    return authError(error);
  }

  try {
    const body = scanSchema.parse(await readJson(request, 8192));

    if (body.mode === "transportation") {
      if (!body.route || !body.busNumber) {
        return Response.json(
          { error: "Please select a route and bus number (1–12)." },
          { status: 400 }
        );
      }
      const validRoute = TRANSPORT_ROUTES.find((r) => r.label === body.route);
      if (!validRoute) {
        return Response.json({ error: "Invalid transport route." }, { status: 400 });
      }
    }

    const found = await lookupParticipantForLogistics(body.passId);
    if (!found.ok) {
      return Response.json({ ok: false, error: found.error }, { status: 404 });
    }

    if (body.previewOnly) {
      return Response.json({
        ok: true,
        preview: true,
        student: found.student,
      });
    }

    const now = new Date();
    const date = todayIstDateString();
    const col = await logisticsLogs();

    const doc = {
      date,
      mode: body.mode,
      direction:
        body.mode === "transportation"
          ? body.direction ??
            TRANSPORT_ROUTES.find((r) => r.label === body.route)?.direction ??
            "morning"
          : undefined,
      route: body.mode === "transportation" ? body.route : undefined,
      busNumber: body.mode === "transportation" ? body.busNumber : undefined,
      accommodationAction:
        body.mode === "accommodation"
          ? body.accommodationAction ?? "checkin"
          : undefined,
      passId: found.student.passNo,
      studentName: found.student.name,
      grNo: found.student.grNo,
      branch: found.student.branch,
      gender: found.student.gender,
      role: found.student.role,
      photoUrl: found.student.photoUrl,
      scannedAt: now,
      scannedByUid: coordinator.uid,
      scannedByEmail: coordinator.email,
      scannedByName: coordinator.name,
    };

    const inserted = await col.insertOne(doc);

    return Response.json({
      ok: true,
      student: found.student,
      log: {
        id: String(inserted.insertedId),
        ...doc,
        scannedAt: now.toISOString(),
      },
    });
  } catch (error) {
    if (validationError(error)) return badInput(error);
    return Response.json(
      { error: "Could not record attendance" },
      { status: 503 }
    );
  }
}
