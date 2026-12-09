import { authError } from "@/lib/firebase-admin";
import { authenticatedFoodCoordinator } from "@/lib/food-server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const session = await authenticatedFoodCoordinator(request);
    return Response.json(
      { session },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return authError(error);
  }
}
