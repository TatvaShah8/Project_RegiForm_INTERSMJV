import { authError } from "@/lib/firebase-admin";
import { authenticatedScorer } from "@/lib/match-scoring-server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const scorer = await authenticatedScorer(request);
    return Response.json(
      { scorer },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return authError(error);
  }
}
