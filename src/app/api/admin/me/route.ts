import { authError } from "@/lib/firebase-admin";
import { authenticatedCommandUser } from "@/lib/admin-access-server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const { access } = await authenticatedCommandUser(request);
    return Response.json(
      { access },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return authError(error);
  }
}
