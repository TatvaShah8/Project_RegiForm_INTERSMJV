import "server-only";
import { authenticatedUser } from "@/lib/firebase-admin";
import { isRootAdminUser } from "@/lib/admin-root-config";
import {
  adminAccess,
  diamondRegistrations,
  registrations,
} from "@/lib/mongodb";
import { imageUrls } from "@/lib/supabase";
import type {
  LogisticsRoleLevel,
  LogisticsScanStudent,
} from "@/lib/logistics-types";

export interface LogisticsCoordinatorSession {
  uid: string;
  email: string;
  name: string;
  level: LogisticsRoleLevel;
  source: "root" | "dashboard";
}

export function todayIstDateString(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export async function hasLogisticsCoordinatorAccess(user: {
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
    return (
      perms.includes("logistics_head") || perms.includes("logistics_volunteer")
    );
  } catch {
    return false;
  }
}

export async function authenticatedLogisticsCoordinator(
  request: Request,
  requireHead = false
): Promise<LogisticsCoordinatorSession> {
  const user = await authenticatedUser(request);
  const email = (user.email ?? "").trim().toLowerCase();

  if (isRootAdminUser(user.uid, email)) {
    return {
      uid: user.uid,
      email,
      name: user.displayName || email || "Root Super Admin",
      level: "head",
      source: "root",
    };
  }

  const col = await adminAccess();
  const doc = await col.findOne({
    $or: [{ firebaseUid: user.uid }, ...(email ? [{ email }] : [])],
  });

  if (!doc || doc.status !== "active") {
    throw new Error("FORBIDDEN");
  }

  const perms = Array.isArray(doc.permissions) ? doc.permissions : [];
  const level: LogisticsRoleLevel | null = perms.includes("logistics_head")
    ? "head"
    : perms.includes("logistics_volunteer")
    ? "volunteer"
    : null;

  if (!level) {
    throw new Error("FORBIDDEN");
  }
  if (requireHead && level !== "head") {
    throw new Error("FORBIDDEN");
  }

  return {
    uid: user.uid,
    email,
    name:
      (typeof doc.name === "string" && doc.name.trim()) ||
      user.displayName ||
      email,
    level,
    source: "dashboard",
  };
}

export async function lookupParticipantForLogistics(
  rawPassOrGr: string
): Promise<
  | { ok: true; student: LogisticsScanStudent }
  | { ok: false; error: string }
> {
  const trimmed = rawPassOrGr.trim();
  const passMatch = trimmed.match(/\/pass\/([^/?#]+)/i);
  const passId = (passMatch?.[1] ? decodeURIComponent(passMatch[1]) : trimmed)
    .replace(/^#/, "")
    .trim()
    .toLowerCase();

  const query = {
    $or: [
      { passNo: `#${passId}` },
      { passNo: passId },
      { grnumber: trimmed.toUpperCase() },
    ],
  };

  const projection = {
    firstName: 1,
    middleName: 1,
    surname: 1,
    branch: 1,
    gender: 1,
    role: 1,
    passNo: 1,
    grnumber: 1,
    registrationStatus: 1,
    imagePaths: 1,
  };

  const doc =
    (await (await registrations()).findOne(query, { projection })) ??
    (await (await diamondRegistrations()).findOne(query, { projection }));

  if (!doc) {
    return { ok: false, error: "Pass not found in registrations." };
  }
  if (doc.registrationStatus !== "completed") {
    return { ok: false, error: "Participant registration is not completed." };
  }

  const urls = await imageUrls(
    Array.isArray(doc.imagePaths) ? doc.imagePaths.slice(0, 1) : []
  ).catch(() => []);

  const name =
    [doc.firstName, doc.middleName, doc.surname]
      .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      .join(" ") || "Participant";

  return {
    ok: true,
    student: {
      passNo: typeof doc.passNo === "string" ? doc.passNo : `#${passId}`,
      grNo: typeof doc.grnumber === "string" ? doc.grnumber : "",
      name,
      branch: typeof doc.branch === "string" ? doc.branch : "",
      gender: typeof doc.gender === "string" ? doc.gender : "",
      role: typeof doc.role === "string" ? doc.role : "sports",
      photoUrl: urls[0] ?? null,
    },
  };
}
