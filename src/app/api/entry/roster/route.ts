import { authError } from "@/lib/firebase-admin";
import { entryLogs } from "@/lib/mongodb";
import {
  authenticatedEntryOperator,
  loadEntryRoster,
  todayIstDateString,
} from "@/lib/entry-server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  let operator;
  try {
    operator = await authenticatedEntryOperator(request);
  } catch (error) {
    return authError(error);
  }

  try {
    const url = new URL(request.url);
    const date = url.searchParams.get("date") || todayIstDateString();
    const logsOnly = url.searchParams.get("logsOnly") === "1";

    const logCol = await entryLogs();
    const [recentDocs, totalToday, roster] = await Promise.all([
      logCol.find({ date }).sort({ scannedAt: -1 }).limit(100).toArray(),
      logCol.countDocuments({ date }),
      logsOnly ? Promise.resolve(null) : loadEntryRoster(),
    ]);

    const logs = recentDocs.map((d) => ({
      id: String(d._id),
      date: String(d.date ?? date),
      gate: String(d.gate ?? "Main Gate"),
      passId: String(d.passId ?? ""),
      passNo: String(d.passNo ?? ""),
      grNo: String(d.grNo ?? "—"),
      name: String(d.name ?? ""),
      branch: String(d.branch ?? "—"),
      gender: String(d.gender ?? "—"),
      role: String(d.role ?? "participant"),
      photoUrl: typeof d.photoUrl === "string" ? d.photoUrl : null,
      scannedAt:
        d.scannedAt instanceof Date
          ? d.scannedAt.toISOString()
          : String(d.scannedAt ?? ""),
      scannedByName: String(d.scannedByName ?? ""),
    }));

    return Response.json(
      {
        operator,
        date,
        totalToday,
        logs,
        ...(roster ? { roster } : {}),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return Response.json(
      { error: "Could not load entry dashboard data" },
      { status: 503 }
    );
  }
}
