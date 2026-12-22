import { z } from "zod";
import { EDIT_SPORTS_OPEN, getGirlsSportsEditMode, getSportMaxPlayers, isQuotaExemptBranch } from "@/lib/fest";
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
  indoor: z.array(z.string()).max(5),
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

    const editMode = getGirlsSportsEditMode(record.gender, record.branch);
    if (editMode === "none") {
      return Response.json(
        {
          error:
            "Sports editing is only available for Girls of Vadodara, Pune, Vallabh Vidyanagar, Ahmedabad, and Surat.",
        },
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
    const bhavnagar = isQuotaExemptBranch(record.branch, record.gender);
    if (
      count < 1 ||
      (!bhavnagar && (count > 3 || parsed.outdoor.length > 2 || parsed.indoor.length > 2))
    ) {
      throw new Error("INVALID_SPORTS_QUOTA");
    }

    const existingOutdoor = new Set<string>(
      Array.isArray(record.outdoor) ? record.outdoor : []
    );
    const existingIndoor = new Set<string>(
      Array.isArray(record.indoor) ? record.indoor : []
    );
    if (editMode === "delete-only") {
      const hasNewSport =
        parsed.outdoor.some((sp) => !existingOutdoor.has(sp)) ||
        parsed.indoor.some((sp) => !existingIndoor.has(sp));
      if (hasNewSport) {
        return Response.json(
          {
            error:
              "You can only delete previously selected sports; adding new sports is not allowed.",
          },
          { status: 403 }
        );
      }
    }

    const existingOwnSports = new Set<string>([
      ...existingOutdoor,
      ...existingIndoor,
    ]);

    if (!bhavnagar && typeof collection.countDocuments === "function") {
      for (const sportName of [...parsed.outdoor, ...parsed.indoor]) {
        if (existingOwnSports.has(sportName)) continue;
        const max = getSportMaxPlayers(record.gender, sportName);
        if (max === null) continue;
        const registeredCount = await collection.countDocuments({
          registrationStatus: "completed",
          role: "sports",
          branch: record.branch,
          gender: record.gender,
          firebaseUid: { $ne: user.uid },
          $or: [{ outdoor: sportName }, { indoor: sportName }],
        });
        if (registeredCount >= max) {
          return Response.json(
            {
              error: `You cannot register for ${sportName} because your branch has reached the maximum number of allowed registrations.`,
            },
            { status: 409 }
          );
        }
      }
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
