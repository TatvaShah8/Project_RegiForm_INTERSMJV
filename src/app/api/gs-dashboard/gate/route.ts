import { authenticatedGsViewer, authError } from "@/lib/firebase-admin";
import {
  createGsUnlockToken,
  getPinStatus,
  isAuthFresh,
  isValidSixDigitPin,
  recordGsAuditLog,
  setupViewerPin,
  verifyViewerPin,
} from "@/lib/gs-security";
import { readJson } from "@/lib/request-body";

export const runtime = "nodejs";

export async function GET(request: Request) {
  let user, authTime, scope;
  try {
    ({ user, authTime, scope } = await authenticatedGsViewer(request));
  } catch (error) {
    return authError(error);
  }

  try {
    const pinStatus = await getPinStatus(user.uid);
    return Response.json(
      {
        authorized: true,
        needsReauth: !isAuthFresh(authTime),
        pinConfigured: pinStatus.pinConfigured,
        isLocked: pinStatus.isLocked,
        lockedUntil: pinStatus.lockedUntil,
        scope,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("GS gate status failed:", error);
    return Response.json(
      { error: "Security check unavailable. Please try again." },
      { status: 503 }
    );
  }
}

export async function POST(request: Request) {
  let user, authTime, scope;
  try {
    ({ user, authTime, scope } = await authenticatedGsViewer(request));
  } catch (error) {
    return authError(error);
  }

  if (!isAuthFresh(authTime)) {
    return Response.json(
      {
        code: "REAUTH_REQUIRED",
        error: "Please re-authenticate with your password or Google before unlocking the database.",
      },
      { status: 403 }
    );
  }

  try {
    const body = (await readJson(request)) as {
      action?: string;
      pin?: string;
      confirmPin?: string;
      acceptedConfidentiality?: boolean;
    };

    const pin = String(body.pin ?? "").trim();
    const acceptedConfidentiality = body.acceptedConfidentiality === true;
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;

    if (body.action === "setup-pin") {
      if (!isValidSixDigitPin(pin)) {
        return Response.json(
          { error: "PIN must be exactly 6 digits." },
          { status: 400 }
        );
      }
      if (pin !== String(body.confirmPin ?? "").trim()) {
        return Response.json(
          { error: "PIN and Confirm PIN do not match." },
          { status: 400 }
        );
      }
      if (!acceptedConfidentiality) {
        return Response.json(
          { error: "Please accept the confidentiality agreement." },
          { status: 400 }
        );
      }

      await setupViewerPin(user.uid, user.email!, pin);
      await recordGsAuditLog({
        uid: user.uid,
        email: user.email!,
        action: "pin_setup",
        scope,
        ip,
      });

      const unlockToken = createGsUnlockToken(user.uid, authTime);
      await recordGsAuditLog({
        uid: user.uid,
        email: user.email!,
        action: "unlock",
        scope,
        ip,
      });
      return Response.json({ ok: true, unlockToken }, { headers: { "Cache-Control": "no-store" } });
    }

    if (body.action === "verify-pin") {
      if (!acceptedConfidentiality) {
        return Response.json(
          { error: "Please accept the confidentiality agreement." },
          { status: 400 }
        );
      }

      const result = await verifyViewerPin(user.uid, pin);
      if (!result.ok) {
        return Response.json({ error: result.error }, { status: 403 });
      }

      const unlockToken = createGsUnlockToken(user.uid, authTime);
      await recordGsAuditLog({
        uid: user.uid,
        email: user.email!,
        action: "unlock",
        scope,
        ip,
      });
      return Response.json({ ok: true, unlockToken }, { headers: { "Cache-Control": "no-store" } });
    }

    return Response.json({ error: "Invalid action." }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not verify security gate.";
    return Response.json({ error: message }, { status: 400 });
  }
}
