import { authenticatedUser, authError, hasGsDatabaseAccess, isFirebaseUserVerified } from "@/lib/firebase-admin";
import { hasFoodCoordinatorAccess } from "@/lib/food-server";
import { hasLogisticsCoordinatorAccess } from "@/lib/logistics-server";
import { hasEntryGateAccess } from "@/lib/entry-server";
import { hasCommandDashboardAccess } from "@/lib/admin-access-server";
import { hasScoringCoordinatorAccess } from "@/lib/match-scoring-server";
import { diamondRegistrations, registrations } from "@/lib/mongodb";
import { registrationProfile } from "@/lib/registration-profile";
export const runtime = "nodejs";
export async function GET(request: Request) {
  let user;
  try { user = await authenticatedUser(request, false); } catch (error) { return authError(error); }
  try {
    const record =
      (await (await registrations()).findOne({ firebaseUid: user.uid })) ??
      (await (await diamondRegistrations()).findOne({ firebaseUid: user.uid }));
    return Response.json({ account: record ? { ...await registrationProfile(record), emailVerified: isFirebaseUserVerified(user), hasDatabaseAccess: hasGsDatabaseAccess(user), hasFoodAccess: await hasFoodCoordinatorAccess(user), hasScoringAccess: await hasScoringCoordinatorAccess(user), hasCommandAccess: await hasCommandDashboardAccess(user), hasLogisticsAccess: await hasLogisticsCoordinatorAccess(user), hasEntryAccess: await hasEntryGateAccess(user) } : null }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Profile load failed:", error instanceof Error ? error.message : error);
    const msg = "Could not load your registration. Please try again.";
    return Response.json({ error: msg }, { status: 503 });
  }
}
