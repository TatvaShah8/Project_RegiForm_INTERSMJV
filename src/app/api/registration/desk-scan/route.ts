import { ObjectId, type Document } from "mongodb";
import { z } from "zod";
import { authError, authenticatedUser } from "@/lib/firebase-admin";
import { isRootAdminUser } from "@/lib/admin-root-config";
import { adminAccess, diamondRegistrations, registrations } from "@/lib/mongodb";
import { readJson } from "@/lib/request-body";
import { badInput, validationError } from "@/lib/registration-helpers";
import { imageUrls } from "@/lib/supabase";

export const runtime = "nodejs";

const deskScanSchema = z.object({
  passId: z.string().trim().min(1).max(300),
  action: z.enum(["preview", "checkin", "kit"]).default("preview"),
  issueKit: z.boolean().optional(),
});

async function authorizeDeskOperator(request: Request) {
  const user = await authenticatedUser(request);
  const email = (user.email ?? "").trim().toLowerCase();
  if (isRootAdminUser(user.uid, email)) {
    return { uid: user.uid, email, name: user.displayName || email || "Super Admin" };
  }
  const col = await adminAccess();
  const doc = await col.findOne({
    $or: [{ firebaseUid: user.uid }, ...(email ? [{ email }] : [])],
  });
  const perms = Array.isArray(doc?.permissions) ? doc.permissions : [];
  if (!doc || doc.status !== "active" || !perms.includes("verify_registrations")) {
    throw new Error("FORBIDDEN");
  }
  return { uid: user.uid, email, name: String(doc.name || email || "Desk Volunteer") };
}

function extractPassCandidate(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    if (/^https?:\/\//i.test(trimmed)) {
      const url = new URL(trimmed);
      const parts = url.pathname.split("/").filter(Boolean);
      const passIdx = parts.findIndex((p) => p.toLowerCase() === "pass");
      if (passIdx !== -1 && parts[passIdx + 1]) {
        return decodeURIComponent(parts[passIdx + 1]).trim();
      }
    }
  } catch {}
  return trimmed;
}

async function findParticipant(rawPass: string): Promise<{
  doc: Document;
  collectionName: "registrations" | "diamond_registrations";
} | null> {
  const candidate = extractPassCandidate(rawPass);
  if (!candidate) return null;
  const cleanHash = candidate.replace(/^#/, "").trim();
  const escaped = cleanHash.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const queries: Document[] = [
    { passNo: `#${cleanHash}` },
    { passNo: cleanHash },
    { grnumber: new RegExp(`^${escaped}$`, "i") },
  ];
  if (ObjectId.isValid(cleanHash)) {
    queries.unshift({ _id: new ObjectId(cleanHash) });
  }

  const regCol = await registrations();
  const regDoc = await regCol.findOne({ $or: queries });
  if (regDoc) return { doc: regDoc, collectionName: "registrations" };

  const diaCol = await diamondRegistrations();
  const diaDoc = await diaCol.findOne({ $or: queries });
  if (diaDoc) return { doc: diaDoc, collectionName: "diamond_registrations" };

  return null;
}

async function serializeParticipant(doc: Document) {
  const urls = await imageUrls(Array.isArray(doc.imagePaths) ? doc.imagePaths : []).catch(
    () => []
  );
  const name = [doc.firstName, doc.middleName, doc.surname]
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .join(" ");
  const sports = [
    ...(Array.isArray(doc.outdoor) ? doc.outdoor : []),
    ...(Array.isArray(doc.indoor) ? doc.indoor : []),
  ];
  return {
    id: doc._id?.toString?.() ?? "",
    passNo: String(doc.passNo || (doc._id ? `#${doc._id.toString()}` : "")),
    grNo: String(doc.grnumber || "—"),
    name: name || "SMJV Participant",
    branch: String(doc.branch || "—"),
    gender: String(doc.gender || "—"),
    role: String(doc.role || "participant"),
    bloodGroup: String(doc.bloodGroup || "—"),
    mobile: String(doc.phone || "").replace(/^\+91/, ""),
    email: String(doc.email || "—"),
    tshirt: String(doc.tshirt || "—"),
    waist: String(doc.waist || "—"),
    jerseyNumber: doc.jerseyNumber !== undefined ? String(doc.jerseyNumber) : "",
    sports,
    isVerified: Boolean(doc.isVerified),
    deskCheckedIn: Boolean(doc.deskCheckedIn),
    deskCheckedInAt: doc.deskCheckedInAt ? new Date(doc.deskCheckedInAt).toISOString() : null,
    kitIssued: Boolean(doc.kitIssued),
    kitIssuedAt: doc.kitIssuedAt ? new Date(doc.kitIssuedAt).toISOString() : null,
    photoUrl: urls[0] ?? (Array.isArray(doc.imageUrls) ? doc.imageUrls[0] : null) ?? null,
  };
}

export async function GET(request: Request) {
  try {
    const operator = await authorizeDeskOperator(request);
    const regCol = await registrations();
    const [totalReg, checkedInReg, kitIssuedReg, recentDocs] = await Promise.all([
      regCol.countDocuments({ registrationStatus: "completed" }),
      regCol.countDocuments({ deskCheckedIn: true }),
      regCol.countDocuments({ kitIssued: true }),
      regCol
        .find(
          { deskCheckedIn: true },
          {
            projection: {
              firstName: 1,
              middleName: 1,
              surname: 1,
              grnumber: 1,
              passNo: 1,
              branch: 1,
              gender: 1,
              role: 1,
              tshirt: 1,
              waist: 1,
              jerseyNumber: 1,
              deskCheckedIn: 1,
              deskCheckedInAt: 1,
              kitIssued: 1,
              kitIssuedAt: 1,
            },
          }
        )
        .sort({ deskCheckedInAt: -1 })
        .limit(50)
        .toArray(),
    ]);

    const logs = recentDocs.map((d) => ({
      id: d._id.toString(),
      name: [d.firstName, d.middleName, d.surname].filter(Boolean).join(" "),
      grNo: String(d.grnumber || "—"),
      passNo: String(d.passNo || `#${d._id.toString()}`),
      branch: String(d.branch || "—"),
      gender: String(d.gender || "—"),
      role: String(d.role || "—"),
      tshirt: String(d.tshirt || "—"),
      waist: String(d.waist || "—"),
      jerseyNumber: d.jerseyNumber !== undefined ? String(d.jerseyNumber) : "",
      deskCheckedInAt: d.deskCheckedInAt ? new Date(d.deskCheckedInAt).toISOString() : null,
      kitIssued: Boolean(d.kitIssued),
    }));

    return Response.json(
      {
        ok: true,
        operator,
        stats: {
          totalCompleted: totalReg,
          checkedIn: checkedInReg,
          kitIssued: kitIssuedReg,
        },
        logs,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return Response.json(
        { error: "Registration Desk access requires verification permission." },
        { status: 403 }
      );
    }
    return authError(error);
  }
}

export async function POST(request: Request) {
  let operator;
  try {
    operator = await authorizeDeskOperator(request);
  } catch (error) {
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return Response.json(
        { error: "Registration Desk access requires verification permission." },
        { status: 403 }
      );
    }
    return authError(error);
  }

  try {
    const body = deskScanSchema.parse(await readJson(request, 8192));
    const found = await findParticipant(body.passId);
    if (!found) {
      return Response.json(
        { ok: false, error: "No registered participant found for this QR / Pass / GR No." },
        { status: 404 }
      );
    }

    const col =
      found.collectionName === "diamond_registrations"
        ? await diamondRegistrations()
        : await registrations();

    if (body.action !== "preview") {
      const now = new Date();
      const actor = operator.email || operator.uid;
      const updateSet: Record<string, unknown> = {
        deskCheckedIn: true,
        deskCheckedInAt: found.doc.deskCheckedInAt ?? now,
        deskCheckedInBy: found.doc.deskCheckedInBy ?? actor,
        isVerified: true,
        updatedAt: now,
      };
      if (body.action === "kit" || body.issueKit) {
        updateSet.kitIssued = true;
        updateSet.kitIssuedAt = found.doc.kitIssuedAt ?? now;
        updateSet.kitIssuedBy = found.doc.kitIssuedBy ?? actor;
      }
      await col.updateOne({ _id: found.doc._id }, { $set: updateSet });
      const refreshed = await col.findOne({ _id: found.doc._id });
      if (refreshed) {
        return Response.json({
          ok: true,
          participant: await serializeParticipant(refreshed),
        });
      }
    }

    return Response.json({
      ok: true,
      participant: await serializeParticipant(found.doc),
    });
  } catch (error) {
    if (validationError(error)) return badInput(error);
    console.error("Desk scan failed:", error);
    return Response.json({ error: "Could not process desk scan." }, { status: 500 });
  }
}
