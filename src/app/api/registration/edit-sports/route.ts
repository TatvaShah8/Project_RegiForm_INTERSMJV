import { z } from "zod";
import { EDIT_SPORTS_OPEN } from "@/lib/fest";
import { authError, authenticatedUser } from "@/lib/firebase-admin";
import { registrations } from "@/lib/mongodb";
import {
  badInput,
  validateSports,
  validationError,
} from "@/lib/registration-helpers";
import { readForm } from "@/lib/request-body";

export const runtime = "nodejs";

const editSportsSchema = z.object({
  outdoor: z.array(z.string()).max(5),
  indoor: z.array(z.string()).max(4),
});

export async function PATCH(request: Request) {
  if (!EDIT_SPORTS_OPEN) {
    return Response.json(
      { error: "Registration editing is currently closed." },
      { status: 403 }
    );
  }
  let user;
  try {
    user = await authenticatedUser(request);
  } catch (error) {
    return authError(error);
  }

  try {
    const form = await readForm(request);
    const collection = await registrations();
    const record = await collection.findOne({ firebaseUid: user.uid });

    if (!record || record.registrationStatus !== "completed") {
      return Response.json({ error: "Completed registration not found" }, { status: 404 });
    }
    if (record.role !== "sports") {
      return Response.json(
        { error: "This edit form is only for Sports player registrations." },
        { status: 403 }
      );
    }

    const outdoorRaw = JSON.parse(String(form.get("outdoor") ?? "[]"));
    const indoorRaw = JSON.parse(String(form.get("indoor") ?? "[]"));
    if (
      !Array.isArray(outdoorRaw) ||
      !Array.isArray(indoorRaw) ||
      [...outdoorRaw, ...indoorRaw].some((s) => typeof s !== "string")
    ) {
      throw new Error("INVALID_SPORTS");
    }

    const parsed = editSportsSchema.parse({
      outdoor: outdoorRaw,
      indoor: indoorRaw,
    });

    validateSports(parsed.outdoor, parsed.indoor, record.gender, "sports");

    const count = parsed.outdoor.length + parsed.indoor.length;
    const bhavnagar = record.branch === "bhavnagar";
    const isFemale = record.gender === "FEMALE";
    if (
      count < 1 ||
      (!bhavnagar && (count > 3 || (!isFemale && (parsed.outdoor.length > 2 || parsed.indoor.length > 2))))
    ) {
      throw new Error("INVALID_SPORTS_QUOTA");
    }

    const updateFields: Record<string, unknown> = {
      outdoor: parsed.outdoor,
      indoor: parsed.indoor,
      outdoorSports: parsed.outdoor.join(", ") || "None",
      indoorSports: parsed.indoor.join(", ") || "None",
      updatedAt: new Date(),
    };

    const result = await collection.updateOne(
      { firebaseUid: user.uid, registrationStatus: "completed", role: "sports" },
      { $set: updateFields }
    );

    if (!result.matchedCount) {
      throw new Error("REGISTRATION_NOT_FOUND");
    }

    return Response.json({
      success: true,
      reverificationRequired: false,
    });
  } catch (error) {
    if (validationError(error)) return badInput(error);
    console.error("Edit sports registration failed");
    return Response.json(
      { error: "Unable to update your sports selection. Please try again." },
      { status: 500 }
    );
  }
}
