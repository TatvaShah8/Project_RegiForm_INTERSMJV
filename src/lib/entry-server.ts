import "server-only";
import { ObjectId, type Document } from "mongodb";
import { authenticatedUser } from "@/lib/firebase-admin";
import { isRootAdminUser } from "@/lib/admin-root-config";
import { adminAccess, diamondRegistrations, registrations } from "@/lib/mongodb";
import { imageUrls } from "@/lib/supabase";

export interface EntryOperator {
  uid: string;
  email: string;
  name: string;
}

export interface EntryParticipant {
  id: string;
  passNo: string;
  grNo: string;
  name: string;
  branch: string;
  gender: string;
  role: string;
  photoUrl: string | null;
}

const ENTRY_PERMISSIONS = new Set([
  "logistics_head",
  "logistics_volunteer",
  "verify_registrations",
  "food_main",
  "manage_access",
]);

export function todayIstDateString(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export async function hasEntryGateAccess(user: {
  uid: string;
  email?: string;
}): Promise<boolean> {
  const email = (user.email ?? "").trim().toLowerCase();
  if (isRootAdminUser(user.uid, email)) return true;
  try {
    const col = await adminAccess();
    const doc = await col.findOne({
      $or: [{ firebaseUid: user.uid }, ...(email ? [{ email }] : [])],
    });
    if (!doc || doc.status !== "active") return false;
    const perms = Array.isArray(doc.permissions) ? doc.permissions : [];
    return perms.some((p) => typeof p === "string" && ENTRY_PERMISSIONS.has(p));
  } catch {
    return false;
  }
}

export async function authenticatedEntryOperator(
  request: Request
): Promise<EntryOperator> {
  const user = await authenticatedUser(request);
  const email = (user.email ?? "").trim().toLowerCase();
  if (isRootAdminUser(user.uid, email)) {
    return {
      uid: user.uid,
      email,
      name: user.displayName || email || "Super Admin",
    };
  }
  const col = await adminAccess();
  const doc = await col.findOne({
    $or: [{ firebaseUid: user.uid }, ...(email ? [{ email }] : [])],
  });
  const perms = Array.isArray(doc?.permissions) ? doc.permissions : [];
  const allowed =
    doc &&
    doc.status === "active" &&
    perms.some((p) => typeof p === "string" && ENTRY_PERMISSIONS.has(p));

  if (!allowed) {
    throw new Error("FORBIDDEN");
  }
  return {
    uid: user.uid,
    email,
    name: String(doc.name || email || "Entry Volunteer"),
  };
}

export function extractPassCandidate(raw: string): string {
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
  } catch {
    // Fall through
  }
  return trimmed;
}

async function resolveBatchImageUrls(paths: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (paths.length === 0) return map;
  const unique = Array.from(new Set(paths));
  const chunkSize = 200;
  for (let i = 0; i < unique.length; i += chunkSize) {
    const chunk = unique.slice(i, i + chunkSize);
    try {
      const urls = await imageUrls(chunk);
      chunk.forEach((p, idx) => {
        if (urls[idx]) map.set(p, urls[idx]);
      });
    } catch {
      // Fallback per-item if one path in chunk is missing
      await Promise.all(
        chunk.map(async (p) => {
          try {
            const [u] = await imageUrls([p]);
            if (u) map.set(p, u);
          } catch {
            // Skip broken path
          }
        })
      );
    }
  }
  return map;
}

function docToParticipant(
  doc: Document,
  urlMap: Map<string, string>
): EntryParticipant {
  const name = [doc.firstName, doc.middleName, doc.surname]
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .join(" ");
  const firstPath =
    Array.isArray(doc.imagePaths) && typeof doc.imagePaths[0] === "string"
      ? doc.imagePaths[0]
      : null;

  return {
    id: doc._id?.toString?.() ?? "",
    passNo: String(doc.passNo || (doc._id ? `#${doc._id.toString()}` : "")),
    grNo: String(doc.grnumber || "—"),
    name: name || "SMJV Participant",
    branch: String(doc.branch || "—"),
    gender: String(doc.gender || "—"),
    role: String(doc.role || "participant"),
    photoUrl: firstPath ? urlMap.get(firstPath) ?? null : null,
  };
}

export async function loadEntryRoster(): Promise<EntryParticipant[]> {
  const projection = {
    _id: 1,
    passNo: 1,
    grnumber: 1,
    firstName: 1,
    middleName: 1,
    surname: 1,
    branch: 1,
    gender: 1,
    role: 1,
    imagePaths: 1,
  };

  const [regCol, diaCol] = await Promise.all([
    registrations(),
    diamondRegistrations(),
  ]);

  const [regDocs, diaDocs] = await Promise.all([
    regCol
      .find(
        { $or: [{ status: "completed" }, { completedAt: { $exists: true } }] },
        { projection }
      )
      .toArray(),
    diaCol.find({}, { projection }).toArray(),
  ]);

  const allDocs = [...regDocs, ...diaDocs];
  const paths: string[] = [];
  for (const d of allDocs) {
    if (Array.isArray(d.imagePaths) && typeof d.imagePaths[0] === "string") {
      paths.push(d.imagePaths[0]);
    }
  }

  const urlMap = await resolveBatchImageUrls(paths);
  return allDocs.map((d) => docToParticipant(d, urlMap));
}

export async function lookupEntryParticipant(
  rawPass: string
): Promise<EntryParticipant | null> {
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
  let doc = await regCol.findOne({ $or: queries });
  if (!doc) {
    const diaCol = await diamondRegistrations();
    doc = await diaCol.findOne({ $or: queries });
  }
  if (!doc) return null;

  const firstPath =
    Array.isArray(doc.imagePaths) && typeof doc.imagePaths[0] === "string"
      ? doc.imagePaths[0]
      : null;
  const urlMap = firstPath
    ? await resolveBatchImageUrls([firstPath])
    : new Map<string, string>();
  return docToParticipant(doc, urlMap);
}
