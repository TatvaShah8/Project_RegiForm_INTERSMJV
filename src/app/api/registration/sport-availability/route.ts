import { authenticatedUser, authError } from "@/lib/firebase-admin";
import {
  getIndoorSportsForGender,
  getOutdoorSportsForGender,
  getSportMaxPlayers,
  isQuotaExemptBranch,
} from "@/lib/fest";
import { registrations } from "@/lib/mongodb";

export const runtime = "nodejs";

export async function GET(request: Request) {
  let user;
  try {
    user = await authenticatedUser(request);
  } catch (error) {
    return authError(error);
  }

  try {
    const collection = await registrations();
    const own = await collection.findOne({ firebaseUid: user.uid });
    if (!own?.branch || !own.gender) {
      return Response.json(
        { error: "Select branch and gender first" },
        { status: 409 }
      );
    }

    const docs = await collection
      .find(
        {
          registrationStatus: "completed",
          role: "sports",
          branch: own.branch,
          gender: own.gender,
          firebaseUid: { $ne: user.uid },
        },
        { projection: { outdoor: 1, indoor: 1 } }
      )
      .toArray();

    const counts: Record<string, number> = {};
    for (const doc of docs) {
      const all = [
        ...(Array.isArray(doc.outdoor) ? doc.outdoor : []),
        ...(Array.isArray(doc.indoor) ? doc.indoor : []),
      ];
      for (const s of all) {
        const key = String(s).trim().toUpperCase();
        if (!key) continue;
        counts[key] = (counts[key] ?? 0) + 1;
      }
    }

    const sportNames = [
      ...getOutdoorSportsForGender(own.gender).map((s) => s.name),
      ...getIndoorSportsForGender(own.gender).map((s) => s.name),
    ];

    const isBhavnagar = isQuotaExemptBranch(own.branch, own.gender);

    const sports: Record<
      string,
      { count: number; max: number | null; full: boolean; overLimit: boolean }
    > = {};

    for (const name of sportNames) {
      const count = counts[name] ?? 0;
      const max = getSportMaxPlayers(own.gender, name);
      sports[name] = {
        count,
        max,
        full: !isBhavnagar && max !== null && count >= max,
        overLimit: !isBhavnagar && max !== null && count > max,
      };
    }

    return Response.json(
      { branch: own.branch, gender: own.gender, sports },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return Response.json(
      { error: "Unable to check sport availability" },
      { status: 503 }
    );
  }
}
