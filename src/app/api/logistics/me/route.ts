import { authError } from "@/lib/firebase-admin";
import { authenticatedLogisticsCoordinator } from "@/lib/logistics-server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const coordinator = await authenticatedLogisticsCoordinator(request);
    return Response.json(
      { coordinator },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return authError(error);
  }
}
