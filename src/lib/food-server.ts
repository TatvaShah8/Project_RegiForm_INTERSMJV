import "server-only";
import { authenticatedUser } from "@/lib/firebase-admin";
import { isRootAdminUser } from "@/lib/admin-root-config";
import { findFoodAllowlistEntry } from "@/lib/food-access-config";
import {
  adminAccess,
  diamondRegistrations,
  foodLogs,
  foodMenus,
  registrations,
} from "@/lib/mongodb";
import { imageUrls } from "@/lib/supabase";
import type {
  FoodMenuItem,
  FoodRoleLevel,
  FoodRosterEntry,
  MealType,
} from "@/lib/food-types";

export interface FoodCoordinatorSession {
  uid: string;
  email: string;
  name: string;
  level: FoodRoleLevel;
  source: "root" | "config" | "dashboard";
}

export async function hasFoodCoordinatorAccess(user: {
  uid: string;
  email?: string;
}): Promise<boolean> {
  const email = (user.email ?? "").trim().toLowerCase();
  if (isRootAdminUser(user.uid, email)) return true;
  if (findFoodAllowlistEntry(user.uid, email)) return true;
  try {
    const col = await adminAccess();
    const doc = await col.findOne({
      $or: [{ firebaseUid: user.uid }, ...(email ? [{ email }] : [])],
    });
    if (!doc || doc.status !== "active") return false;
    const perms = Array.isArray(doc.permissions) ? doc.permissions : [];
    return perms.includes("food_main") || perms.includes("food_volunteer");
  } catch {
    return false;
  }
}

export async function authenticatedFoodCoordinator(
  request: Request,
  requireMain = false
): Promise<FoodCoordinatorSession> {
  const user = await authenticatedUser(request);
  const email = (user.email ?? "").trim().toLowerCase();

  if (isRootAdminUser(user.uid, email)) {
    return {
      uid: user.uid,
      email,
      name: user.displayName || email || "Root Admin",
      level: "main",
      source: "root",
    };
  }

  const configEntry = findFoodAllowlistEntry(user.uid, email);
  if (configEntry) {
    if (requireMain && configEntry.level !== "main") {
      throw new Error("FORBIDDEN");
    }
    return {
      uid: user.uid,
      email,
      name: configEntry.name || user.displayName || email,
      level: configEntry.level,
      source: "config",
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
  const level: FoodRoleLevel | null = perms.includes("food_main")
    ? "main"
    : perms.includes("food_volunteer")
      ? "volunteer"
      : null;

  if (!level) {
    throw new Error("FORBIDDEN");
  }
  if (requireMain && level !== "main") {
    throw new Error("FORBIDDEN");
  }

  const updates: Record<string, unknown> = { lastActiveAt: new Date() };
  if (!doc.firebaseUid && user.uid) updates.firebaseUid = user.uid;
  await col.updateOne({ _id: doc._id }, { $set: updates }).catch(() => {});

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

// ── In-memory Server Roster Cache (10 minutes) ──────────────────────────────
const ROSTER_TTL_MS = 10 * 60 * 1000;
const rosterCache = globalThis as typeof globalThis & {
  smjvFoodRoster?: {
    loadedAt: number;
    entries: FoodRosterEntry[];
    byPassId: Map<string, FoodRosterEntry>;
    byGrNo: Map<string, FoodRosterEntry>;
  };
};

export function normalizePassId(raw: string): string {
  return raw.trim().replace(/^#/, "").toLowerCase();
}

export async function getFoodRosterCached(forceRefresh = false): Promise<{
  entries: FoodRosterEntry[];
  byPassId: Map<string, FoodRosterEntry>;
  byGrNo: Map<string, FoodRosterEntry>;
  loadedAt: number;
}> {
  const now = Date.now();
  if (
    !forceRefresh &&
    rosterCache.smjvFoodRoster &&
    now - rosterCache.smjvFoodRoster.loadedAt < ROSTER_TTL_MS
  ) {
    return rosterCache.smjvFoodRoster;
  }

  const [regCol, diaCol] = await Promise.all([
    registrations(),
    diamondRegistrations(),
  ]);

  const [regDocs, diaDocs] = await Promise.all([
    regCol
      .find(
        { registrationStatus: "completed" },
        {
          projection: {
            passNo: 1,
            grnumber: 1,
            firstName: 1,
            surname: 1,
            branch: 1,
            gender: 1,
            role: 1,
            imagePaths: 1,
            isVerified: 1,
          },
        }
      )
      .toArray(),
    diaCol
      .find(
        { registrationStatus: "completed" },
        {
          projection: {
            passNo: 1,
            firstName: 1,
            surname: 1,
            branch: 1,
            gender: 1,
            designation: 1,
            imagePaths: 1,
            isVerified: 1,
          },
        }
      )
      .toArray(),
  ]);

  const allDocs = [
    ...regDocs.map((d) => ({ kind: "reg" as const, doc: d })),
    ...diaDocs.map((d) => ({ kind: "diamond" as const, doc: d })),
  ];

  // Resolve all portrait URLs in batches of 50 so roster load is fast and cached
  const firstPaths = allDocs.map(({ doc }) =>
    Array.isArray(doc.imagePaths) && typeof doc.imagePaths[0] === "string"
      ? doc.imagePaths[0]
      : ""
  );
  const resolvedUrls: (string | undefined)[] = new Array(allDocs.length).fill(
    undefined
  );

  const nonEmptyIndices: number[] = [];
  const nonEmptyPaths: string[] = [];
  firstPaths.forEach((p, idx) => {
    if (p) {
      nonEmptyIndices.push(idx);
      nonEmptyPaths.push(p);
    }
  });

  if (nonEmptyPaths.length > 0) {
    const batchSize = 100;
    for (let i = 0; i < nonEmptyPaths.length; i += batchSize) {
      const slicePaths = nonEmptyPaths.slice(i, i + batchSize);
      const sliceIndices = nonEmptyIndices.slice(i, i + batchSize);
      const urls = await imageUrls(slicePaths).catch(() => []);
      sliceIndices.forEach((origIdx, j) => {
        if (urls[j]) resolvedUrls[origIdx] = urls[j];
      });
    }
  }

  const entries: FoodRosterEntry[] = [];
  const byPassId = new Map<string, FoodRosterEntry>();
  const byGrNo = new Map<string, FoodRosterEntry>();

  allDocs.forEach(({ kind, doc }, idx) => {
    const rawPass = typeof doc.passNo === "string" ? doc.passNo : "";
    const passId = normalizePassId(rawPass);
    if (!passId) return;

    const fullName = [doc.firstName, doc.surname]
      .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      .join(" ");

    const grNo =
      kind === "reg" && typeof doc.grnumber === "string"
        ? doc.grnumber.trim().toUpperCase()
        : undefined;

    const category =
      kind === "diamond"
        ? `DIAMOND · ${String(doc.designation || "OFFICIAL").toUpperCase()}`
        : String(doc.role || "PARTICIPANT").toUpperCase();

    const entry: FoodRosterEntry = {
      passId,
      grNo,
      name: fullName || "Participant",
      branch: typeof doc.branch === "string" ? doc.branch : "",
      gender: typeof doc.gender === "string" ? doc.gender : "",
      category,
      photoUrl: resolvedUrls[idx],
      isVerified: Boolean(doc.isVerified),
    };

    entries.push(entry);
    byPassId.set(passId, entry);
    if (grNo) byGrNo.set(grNo, entry);
  });

  const payload = { loadedAt: now, entries, byPassId, byGrNo };
  rosterCache.smjvFoodRoster = payload;
  return payload;
}

export async function getMealCountsForDate(
  date: string
): Promise<Record<MealType, number>> {
  const col = await foodLogs();
  const rows = await col
    .aggregate<{ _id: MealType; count: number }>([
      { $match: { date } },
      { $group: { _id: "$meal", count: { $sum: 1 } } },
    ])
    .toArray();

  const counts: Record<MealType, number> = {
    breakfast: 0,
    lunch: 0,
    dinner: 0,
  };
  for (const r of rows) {
    if (r._id === "breakfast" || r._id === "lunch" || r._id === "dinner") {
      counts[r._id] = r.count;
    }
  }
  return counts;
}

export async function getFoodMenusForDate(
  date: string
): Promise<Record<MealType, FoodMenuItem>> {
  const col = await foodMenus();
  const docs = await col.find({ date }).toArray();
  const map: Record<MealType, FoodMenuItem> = {
    breakfast: { date, meal: "breakfast", items: [], timing: "" },
    lunch: { date, meal: "lunch", items: [], timing: "" },
    dinner: { date, meal: "dinner", items: [], timing: "" },
  };
  for (const d of docs) {
    const m = d.meal as MealType;
    if (m === "breakfast" || m === "lunch" || m === "dinner") {
      map[m] = {
        date,
        meal: m,
        items: Array.isArray(d.items) ? (d.items as string[]) : [],
        timing: typeof d.timing === "string" ? d.timing : "",
        note: typeof d.note === "string" ? d.note : "",
        updatedAt:
          d.updatedAt instanceof Date ? d.updatedAt.toISOString() : undefined,
        updatedBy: typeof d.updatedBy === "string" ? d.updatedBy : undefined,
      };
    }
  }
  return map;
}
