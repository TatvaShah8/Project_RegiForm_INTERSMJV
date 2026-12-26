import { z } from "zod";
import { authError } from "@/lib/firebase-admin";
import { readJson } from "@/lib/request-body";
import { badInput, validationError } from "@/lib/registration-helpers";
import { culturalEntryLogs } from "@/lib/mongodb";
import {
  authenticatedEntryOperator,
  formatIstTime,
  isCulturalRole,
  lookupEntryParticipant,
  todayIstDateString,
  type EntryParticipant,
} from "@/lib/cultural-entry-server";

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

    if (!isCulturalRole(person.role)) {
      return Response.json(
        {
          error: `Rejected: Role is "${person.role}". Only Cultural role IDs are allowed.`,
          participant: person,
        },
        { status: 403 }
      );
    }

    const date = todayIstDateString();
    const now = new Date();
    const entryTimeIst = formatIstTime(now);
    const col = await culturalEntryLogs();

    const existingToday = await col.findOne(
      { passId: person.id, date },
      { projection: { _id: 1 } }
    );

    const insertDoc = {
      date,
      passId: person.id,
      passNo: person.passNo,
      grNo: person.grNo,
      studentName: person.name,
      branchName: person.branch,
      gender: person.gender,
      role: "cultural",
      photoUrl: person.photoUrl,
      entryTimeIst,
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
        passId: person.id,
        passNo: person.passNo,
        grNo: person.grNo,
        studentName: person.name,
        branchName: person.branch,
        gender: person.gender,
        role: "cultural",
        photoUrl: person.photoUrl,
        entryTimeIst,
        scannedAt: now.toISOString(),
        scannedByName: operator.name,
      },
    });
  } catch (error) {
    if (validationError(error)) return badInput(error);
    return Response.json(
      { error: "Could not record cultural entry." },
      { status: 503 }
    );
  }
}
