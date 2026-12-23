import { authenticatedGsViewer, authError } from "@/lib/firebase-admin";
import { gsPostgresPool } from "@/lib/gs-postgres";
import {
  isAuthFresh,
  recordGsAuditLog,
  verifyGsUnlockToken,
} from "@/lib/gs-security";

export const runtime = "nodejs";

function parseSportsList(value?: string | null): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length > 0 && s !== "none");
}

export async function GET(request: Request) {
  let user, authTime, scope;
  try {
    ({ user, authTime, scope } = await authenticatedGsViewer(request));
  } catch (error) {
    return authError(error);
  }

  if (!isAuthFresh(authTime)) {
    return Response.json(
      { code: "REAUTH_REQUIRED", error: "Session too old. Please re-authenticate." },
      { status: 403 }
    );
  }

  const unlockToken = request.headers.get("x-gs-unlock-token");
  if (!verifyGsUnlockToken(unlockToken, user.uid)) {
    return Response.json(
      { code: "PIN_REQUIRED", error: "Please complete the 6-digit PIN and confidentiality check." },
      { status: 403 }
    );
  }

  try {
    const pool = gsPostgresPool();

    const conditions: string[] = [
      `COALESCE(grnumber, '') NOT ILIKE 'DEMO%'`,
      `COALESCE("firstName", '') NOT ILIKE 'Demo%'`,
    ];
    const params: unknown[] = [];

    if (scope.mode === "partial") {
      if (scope.branches.length > 0) {
        params.push(scope.branches);
        conditions.push(`LOWER(branch) = ANY($${params.length}::text[])`);
      }
      if (scope.genders.length > 0) {
        params.push(scope.genders);
        conditions.push(`LOWER(gender) = ANY($${params.length}::text[])`);
      }
      if (scope.completedOnly) {
        conditions.push(`"registrationStatus" = 'completed'`);
      }
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const [statusResult, rowsResult] = await Promise.all([
      pool.query(
        `
        SELECT *
        FROM public.sync_status
        WHERE sync_name = $1
        LIMIT 1
        `,
        ["mongodb_registrations"]
      ),
      pool.query(
        `
        SELECT
          mongo_id,
          "firstName",
          "middleName",
          "surname",
          grnumber,
          "registrationStatus",
          branch,
          branch_id,
          gender,
          role,
          "alsoParticipatesInCultural",
          "outdoorSports",
          "indoorSports",
          "jerseyNumber",
          tshirt,
          waist,
          source_updated_at,
          synced_at
        FROM public.registrations_viewer
        ${whereClause}
        ORDER BY source_updated_at DESC NULLS LAST, synced_at DESC NULLS LAST
        `,
        params
      ),
    ]);

    let rows = rowsResult.rows;
    if (scope.mode === "partial" && scope.sports.length > 0) {
      const allowedSports = new Set(scope.sports);
      rows = rows.filter((r) => {
        const rowSports = [
          ...parseSportsList(r.outdoorSports),
          ...parseSportsList(r.indoorSports),
        ];
        return rowSports.some((sp) => allowedSports.has(sp));
      });
    }

    const summary = {
      total: rows.length,
      completed: rows.filter((r) => r.registrationStatus === "completed").length,
      sports: rows.filter((r) => r.role === "sports").length,
      cultural: rows.filter((r) => r.role === "cultural").length,
      boys: rows.filter((r) => r.gender === "male").length,
      girls: rows.filter((r) => r.gender === "female").length,
    };

    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    await recordGsAuditLog({
      uid: user.uid,
      email: user.email!,
      action: "view_database",
      scope,
      ip,
    });

    return Response.json(
      {
        accessScope: scope,
        syncStatus: statusResult.rows[0] ?? null,
        summary,
        rows,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    console.error("GS dashboard load failed:", message);
    return Response.json(
      {
        error: message.includes("GS_SYNC_DATABASE_URL")
          ? message
          : "Could not load synced registrations from PostgreSQL.",
      },
      { status: 503 }
    );
  }
}
