import "server-only";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { database } from "@/lib/mongodb";
import type { GsViewerScope } from "@/lib/firebase-admin";

const PIN_MAX_ATTEMPTS = 5;
const PIN_LOCKOUT_MS = 15 * 60 * 1000;
const UNLOCK_TOKEN_TTL_MS = 30 * 60 * 1000;
const MAX_REAUTH_AGE_SEC = 15 * 60;

function getHmacSecret(): string {
  const secret =
    process.env.GS_GATE_SECRET ||
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON ||
    process.env.MONGODB_URI;
  if (!secret) {
    throw new Error("Server security secret is not configured.");
  }
  return secret;
}

export function isAuthFresh(authTimeSec?: number): boolean {
  if (!authTimeSec || !Number.isFinite(authTimeSec)) return false;
  const ageSec = Math.floor(Date.now() / 1000) - authTimeSec;
  return ageSec >= 0 && ageSec <= MAX_REAUTH_AGE_SEC;
}

function hashPin(pin: string, saltHex: string): string {
  return scryptSync(pin, Buffer.from(saltHex, "hex"), 32).toString("hex");
}

export function isValidSixDigitPin(pin: string): boolean {
  return /^\d{6}$/.test(pin);
}

export async function getPinStatus(uid: string) {
  const col = (await database()).collection("gs_viewer_pins");
  const doc = await col.findOne({ uid });
  const lockedUntil = doc?.lockedUntil ? new Date(doc.lockedUntil) : null;
  const isLocked = Boolean(lockedUntil && lockedUntil.getTime() > Date.now());
  return {
    pinConfigured: Boolean(doc?.pinHash && doc?.pinSalt),
    isLocked,
    lockedUntil: isLocked ? lockedUntil!.toISOString() : null,
  };
}

export async function setupViewerPin(uid: string, email: string, pin: string) {
  if (!isValidSixDigitPin(pin)) {
    throw new Error("PIN must be exactly 6 digits.");
  }
  const col = (await database()).collection("gs_viewer_pins");
  const existing = await col.findOne({ uid });
  if (existing?.pinHash) {
    throw new Error("PIN is already configured for this account.");
  }
  const saltHex = randomBytes(16).toString("hex");
  const pinHash = hashPin(pin, saltHex);
  const now = new Date();
  await col.updateOne(
    { uid },
    {
      $set: {
        uid,
        email: email.toLowerCase(),
        pinHash,
        pinSalt: saltHex,
        failedAttempts: 0,
        lockedUntil: null,
        updatedAt: now,
      },
      $setOnInsert: { createdAt: now },
    },
    { upsert: true }
  );
}

export async function verifyViewerPin(uid: string, pin: string): Promise<{ ok: boolean; error?: string }> {
  if (!isValidSixDigitPin(pin)) {
    return { ok: false, error: "Enter a valid 6-digit PIN." };
  }
  const col = (await database()).collection("gs_viewer_pins");
  const doc = await col.findOne({ uid });
  if (!doc?.pinHash || !doc?.pinSalt) {
    return { ok: false, error: "PIN is not set up yet." };
  }

  if (doc.lockedUntil && new Date(doc.lockedUntil).getTime() > Date.now()) {
    return {
      ok: false,
      error: "Too many incorrect PIN attempts. Please try again in 15 minutes.",
    };
  }

  const candidate = Buffer.from(hashPin(pin, doc.pinSalt), "hex");
  const stored = Buffer.from(String(doc.pinHash), "hex");
  const matches =
    candidate.length === stored.length && timingSafeEqual(candidate, stored);

  if (!matches) {
    const nextAttempts = Number(doc.failedAttempts ?? 0) + 1;
    const lockedUntil =
      nextAttempts >= PIN_MAX_ATTEMPTS ? new Date(Date.now() + PIN_LOCKOUT_MS) : null;
    await col.updateOne(
      { uid },
      {
        $set: {
          failedAttempts: lockedUntil ? 0 : nextAttempts,
          lockedUntil,
          updatedAt: new Date(),
        },
      }
    );
    return {
      ok: false,
      error: lockedUntil
        ? "Too many incorrect PIN attempts. Locked for 15 minutes."
        : `Incorrect PIN (${PIN_MAX_ATTEMPTS - nextAttempts} attempts left).`,
    };
  }

  await col.updateOne(
    { uid },
    { $set: { failedAttempts: 0, lockedUntil: null, lastVerifiedAt: new Date() } }
  );
  return { ok: true };
}

export function createGsUnlockToken(uid: string, authTimeSec: number): string {
  const exp = Date.now() + UNLOCK_TOKEN_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ uid, authTimeSec, exp })).toString("base64url");
  const sig = createHmac("sha256", getHmacSecret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyGsUnlockToken(token: string | null, uid: string): boolean {
  if (!token || !token.includes(".")) return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;
  const expectedSig = createHmac("sha256", getHmacSecret()).update(payload).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return (
      data.uid === uid &&
      typeof data.exp === "number" &&
      data.exp > Date.now() &&
      isAuthFresh(data.authTimeSec)
    );
  } catch {
    return false;
  }
}

export async function recordGsAuditLog(params: {
  uid: string;
  email: string;
  action: "unlock" | "view_database" | "pin_setup";
  scope: GsViewerScope;
  ip?: string | null;
}) {
  try {
    const col = (await database()).collection("gs_access_logs");
    await col.insertOne({
      uid: params.uid,
      email: params.email.toLowerCase(),
      action: params.action,
      scopeMode: params.scope.mode,
      branches: params.scope.branches,
      genders: params.scope.genders,
      sports: params.scope.sports,
      completedOnly: params.scope.completedOnly,
      ip: params.ip ?? null,
      createdAt: new Date(),
    });
  } catch (err) {
    console.error("Failed to record GS audit log:", err);
  }
}
