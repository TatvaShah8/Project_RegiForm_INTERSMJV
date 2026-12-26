import { authError } from "@/lib/firebase-admin";
import { culturalEntryLogs } from "@/lib/mongodb";
import {
  authenticatedEntryOperator,
  isCulturalRole,
  loadEntryRoster,
  todayIstDateString,
} from "@/lib/cultural-entry-server";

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

    const logCol = await culturalEntryLogs();
    const [recentDocs, totalToday, roster] = await Promise.all([
      logCol.find({ date }).sort({ scannedAt: -1 }).limit(150).toArray(),
      logCol.countDocuments({ date }),
      logsOnly ? Promise.resolve(null) : loadEntryRoster(),
    ]);

    const logs = recentDocs.map((d) => ({
      id: String(d._id),
      date: String(d.date ?? date),
      passId: String(d.passId ?? ""),
      passNo: String(d.passNo ?? ""),
      grNo: String(d.grNo ?? "—"),
      studentName: String(d.studentName ?? ""),
      branchName: String(d.branchName ?? "—"),
      gender: String(d.gender ?? "—"),
      role: String(d.role ?? "cultural"),
      photoUrl: typeof d.photoUrl === "string" ? d.photoUrl : null,
      entryTimeIst: String(d.entryTimeIst ?? ""),
      scannedAt:
        d.scannedAt instanceof Date
          ? d.scannedAt.toISOString()
          : String(d.scannedAt ?? ""),
      scannedByName: String(d.scannedByName ?? ""),
    }));

    const culturalCount = roster
      ? roster.filter((r) => isCulturalRole(r.role)).length
      : undefined;

    return Response.json(
      {
        operator,
        date,
        totalToday,
        ...(culturalCount !== undefined ? { culturalCount } : {}),
        logs,
        ...(roster ? { roster } : {}),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return Response.json(
      { error: "Could not load cultural entry dashboard data" },
      { status: 503 }
    );
  }
}
