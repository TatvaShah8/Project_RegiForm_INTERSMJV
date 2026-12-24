import { z } from "zod";
import { authError } from "@/lib/firebase-admin";
import { readJson } from "@/lib/request-body";
import { badInput, validationError } from "@/lib/registration-helpers";
import { entryLogs } from "@/lib/mongodb";
import {
  authenticatedEntryOperator,
  lookupEntryParticipant,
  todayIstDateString,
  type EntryParticipant,
} from "@/lib/entry-server";

export const runtime = "nodejs";

const participantSnapshotSchema = z.object({
  id: z.string().trim().min(1).max(120),
  passNo: z.string().trim().max(120),
  grNo: z.string().trim().max(80),
  name: z.string().trim().min(1).max(200),
  branch: z.string().trim().max(120),
  gender: z.string().trim().max(40),
  role: z.string().trim().max(80),
  photoUrl: z.string().trim().max(1200).nullable().optional(),
});

const scanSchema = z.object({
  passId: z.string().trim().min(1).max(300),
  gate: z.string().trim().min(1).max(80).default("Main Gate"),
  participant: participantSnapshotSchema.optional(),
});

export async function POST(request: Request) {
  let operator;
  try {
    operator = await authenticatedEntryOperator(request);
  } catch (error) {
    return authError(error);
  }

  try {
    const body = scanSchema.parse(await readJson(request, 16384));
    let person: EntryParticipant | null = body.participant
      ? {
          id: body.participant.id,
          passNo: body.participant.passNo,
          grNo: body.participant.grNo,
          name: body.participant.name,
          branch: body.participant.branch,
          gender: body.participant.gender,
          role: body.participant.role,
          photoUrl: body.participant.photoUrl ?? null,
        }
      : null;

    if (!person) {
      person = await lookupEntryParticipant(body.passId);
    }

    if (!person) {
      return Response.json(
        { error: "Pass or GR number not found." },
        { status: 404 }
      );
    }

    const date = todayIstDateString();
    const now = new Date();
    const col = await entryLogs();

    const existingToday = await col.findOne(
      { passId: person.id, date },
      { projection: { _id: 1, scannedAt: 1, gate: 1 } }
    );

    const insertDoc = {
      date,
      gate: body.gate,
      passId: person.id,
      passNo: person.passNo,
      grNo: person.grNo,
      name: person.name,
      branch: person.branch,
      gender: person.gender,
      role: person.role,
      photoUrl: person.photoUrl,
      scannedAt: now,
      scannedByUid: operator.uid,
      scannedByEmail: operator.email,
      scannedByName: operator.name,
    };

    const res = await col.insertOne(insertDoc);

    return Response.json({
      ok: true,
      alreadyEnteredToday: Boolean(existingToday),
      participant: person,
      entry: {
        id: String(res.insertedId),
        date,
        gate: body.gate,
        passId: person.id,
        passNo: person.passNo,
        grNo: person.grNo,
        name: person.name,
        branch: person.branch,
        gender: person.gender,
        role: person.role,
        photoUrl: person.photoUrl,
        scannedAt: now.toISOString(),
        scannedByName: operator.name,
      },
    });
  } catch (error) {
    if (validationError(error)) return badInput(error);
    return Response.json(
      { error: "Could not record entry scan." },
      { status: 503 }
    );
  }
}
