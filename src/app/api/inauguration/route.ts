import { z } from "zod";
import { authError, authenticatedAdmin } from "@/lib/firebase-admin";
import { matchScores } from "@/lib/mongodb";
import { readJson } from "@/lib/request-body";
import { badInput, validationError } from "@/lib/registration-helpers";

export const runtime = "nodejs";

const INAUGURATION_KEY = "special:inauguration";

const putSchema = z.object({
  status: z.enum(["upcoming", "live", "completed"]),
  streamUrl: z.string().trim().max(500).default(""),
  title: z.string().trim().max(120).optional(),
  venue: z.string().trim().max(120).optional(),
  dateTime: z.string().trim().max(80).optional(),
  note: z.string().trim().max(300).optional(),
});

const DEFAULT_DATA = {
  status: "upcoming" as const,
  streamUrl: "",
  title: "Grand Inauguration Ceremony",
  venue: "SMJV Main Ground, Vadodara",
  dateTime: "24 Dec 2026 · Morning",
  note: "Welcome address, torch relay, oath ceremony & cultural showcase.",
};

export async function GET() {
  try {
    const col = await matchScores();
    const doc = await col.findOne({ matchKey: INAUGURATION_KEY });
    return Response.json(
      {
        status: doc?.inaugurationStatus || DEFAULT_DATA.status,
        streamUrl: doc?.streamUrl || "",
        title: doc?.title || DEFAULT_DATA.title,
        venue: doc?.venue || DEFAULT_DATA.venue,
        dateTime: doc?.dateTime || DEFAULT_DATA.dateTime,
        note: doc?.note || DEFAULT_DATA.note,
        updatedAt: doc?.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return Response.json(DEFAULT_DATA, { headers: { "Cache-Control": "no-store" } });
  }
}

export async function PUT(request: Request) {
  let admin;
  try {
    admin = await authenticatedAdmin(request);
  } catch (error) {
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return Response.json({ error: "Super Admin access required." }, { status: 403 });
    }
    return authError(error);
  }

  try {
    const body = putSchema.parse(await readJson(request, 8192));
    const col = await matchScores();
    const now = new Date();
    await col.updateOne(
      { matchKey: INAUGURATION_KEY },
      {
        $set: {
          matchKey: INAUGURATION_KEY,
          inaugurationStatus: body.status,
          streamUrl: body.streamUrl,
          title: body.title || DEFAULT_DATA.title,
          venue: body.venue || DEFAULT_DATA.venue,
          dateTime: body.dateTime || DEFAULT_DATA.dateTime,
          note: body.note ?? DEFAULT_DATA.note,
          updatedAt: now,
          updatedBy: admin.email || admin.uid,
        },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true }
    );

    const updated = await col.findOne({ matchKey: INAUGURATION_KEY });
    return Response.json({
      ok: true,
      status: updated?.inaugurationStatus || body.status,
      streamUrl: updated?.streamUrl || "",
      title: updated?.title || DEFAULT_DATA.title,
      venue: updated?.venue || DEFAULT_DATA.venue,
      dateTime: updated?.dateTime || DEFAULT_DATA.dateTime,
      note: updated?.note || DEFAULT_DATA.note,
      updatedAt: updated?.updatedAt ? new Date(updated.updatedAt).toISOString() : null,
    });
  } catch (error) {
    if (validationError(error)) return badInput(error);
    return Response.json({ error: "Could not save inauguration stream." }, { status: 500 });
  }
}
