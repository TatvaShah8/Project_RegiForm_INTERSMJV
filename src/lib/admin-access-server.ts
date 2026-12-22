import "server-only";
import { authenticatedUser } from "@/lib/firebase-admin";
import { adminAccess } from "@/lib/mongodb";
import { isRootAdminUser, ROOT_ADMIN_ALLOWLIST } from "@/lib/admin-root-config";
import {
  ALL_ADMIN_PERMISSIONS,
  hasAdminPermission,
  isSuperAdminProfile,
  type AdminAccessEntry,
  type AdminAccessProfile,
  type AdminPermission,
  type AdminRolePreset,
  type AdminScope,
  type DivisionScope,
} from "@/lib/admin-access";

function rootAdminUids(): string[] {
  const envUids = (process.env.ADMIN_FIREBASE_UIDS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return Array.from(new Set([...envUids, ...ROOT_ADMIN_ALLOWLIST.map((r) => r.uid)]));
}

function normalizePermissions(value: unknown): AdminPermission[] {
  if (!Array.isArray(value)) return [];
  const valid = new Set<string>(ALL_ADMIN_PERMISSIONS);
  return Array.from(
    new Set(value.filter((v): v is AdminPermission => typeof v === "string" && valid.has(v)))
  );
}

function normalizeScope(value: unknown): AdminScope {
  const raw = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const genders = Array.isArray(raw.genders)
    ? Array.from(
        new Set(
          raw.genders.filter(
            (g): g is DivisionScope => g === "boys" || g === "girls"
          )
        )
      )
    : [];
  const sports = Array.isArray(raw.sports)
    ? Array.from(
        new Set(
          raw.sports
            .filter((s): s is string => typeof s === "string")
            .map((s) => s.trim().toUpperCase())
            .filter(Boolean)
        )
      )
    : [];
  return { genders, sports };
}

export function serializeAdminAccessEntry(doc: Record<string, unknown>): AdminAccessEntry {
  return {
    email: typeof doc.email === "string" ? doc.email : "",
    firebaseUid: typeof doc.firebaseUid === "string" ? doc.firebaseUid : undefined,
    name: typeof doc.name === "string" ? doc.name : undefined,
    role: (typeof doc.role === "string" ? doc.role : "custom") as AdminRolePreset,
    permissions: normalizePermissions(doc.permissions),
    scope: normalizeScope(doc.scope),
    status: doc.status === "revoked" ? "revoked" : "active",
    grantedBy: typeof doc.grantedBy === "string" ? doc.grantedBy : undefined,
    revokedBy: typeof doc.revokedBy === "string" ? doc.revokedBy : undefined,
    revokedAt: doc.revokedAt instanceof Date ? doc.revokedAt.toISOString() : undefined,
    lastActiveAt: doc.lastActiveAt instanceof Date ? doc.lastActiveAt.toISOString() : undefined,
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : undefined,
    updatedAt: doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : undefined,
  };
}

export async function resolveAdminAccess(user: {
  uid: string;
  email?: string;
  displayName?: string;
}): Promise<AdminAccessProfile> {
  const email = (user.email ?? "").trim().toLowerCase();
  if (isRootAdminUser(user.uid, email) || rootAdminUids().includes(user.uid)) {
    return {
      uid: user.uid,
      email,
      name: user.displayName || "Root Super Admin",
      role: "super_admin",
      permissions: [...ALL_ADMIN_PERMISSIONS],
      scope: { genders: [], sports: [] },
      isRoot: true,
    };
  }

  const col = await adminAccess();
  const doc = await col.findOne({
    $or: [{ firebaseUid: user.uid }, ...(email ? [{ email }] : [])],
  });

  if (!doc || doc.status !== "active") {
    throw new Error("FORBIDDEN");
  }

  const updates: Record<string, unknown> = { lastActiveAt: new Date() };
  if (!doc.firebaseUid && user.uid) {
    updates.firebaseUid = user.uid;
  }
  await col.updateOne({ _id: doc._id }, { $set: updates }).catch(() => {});

  const entry = serializeAdminAccessEntry(doc as Record<string, unknown>);
  return {
    uid: user.uid,
    email: entry.email || email,
    name: entry.name || user.displayName,
    role: entry.role,
    permissions: entry.permissions,
    scope: entry.scope,
    isRoot: false,
  };
}

export async function hasCommandDashboardAccess(user: {
  uid: string;
  email?: string;
  displayName?: string;
}): Promise<boolean> {
  try {
    const access = await resolveAdminAccess(user);
    return isSuperAdminProfile(access);
  } catch {
    return false;
  }
}

export async function authenticatedCommandUser(
  request: Request,
  requiredPermission?: AdminPermission
): Promise<{
  user: Awaited<ReturnType<typeof authenticatedUser>>;
  access: AdminAccessProfile;
}> {
  const user = await authenticatedUser(request);
  const access = await resolveAdminAccess(user);
  if (!isSuperAdminProfile(access)) {
    throw new Error("FORBIDDEN");
  }
  if (requiredPermission && !hasAdminPermission(access, requiredPermission)) {
    throw new Error("FORBIDDEN");
  }
  return { user, access };
}
