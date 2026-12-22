import { z } from "zod";
import { authError } from "@/lib/firebase-admin";
import { readJson } from "@/lib/request-body";
import { badInput, validationError } from "@/lib/registration-helpers";
import { adminAccess } from "@/lib/mongodb";
import {
  authenticatedCommandUser,
  serializeAdminAccessEntry,
} from "@/lib/admin-access-server";
import {
  ADMIN_ROLE_PRESETS,
  ALL_ADMIN_PERMISSIONS,
  type AdminPermission,
  type AdminRolePreset,
} from "@/lib/admin-access";

export const runtime = "nodejs";

const permissionEnum = z.enum([
  "manage_access",
  "edit_schedule",
  "manage_scoring",
  "verify_registrations",
  "manage_support",
  "food_main",
  "food_volunteer",
  "logistics_head",
  "logistics_volunteer",
]);

const roleEnum = z.enum([
  "super_admin",
  "schedule_manager",
  "scorekeeper",
  "verification_support",
  "food_main_coordinator",
  "food_volunteer_coordinator",
  "logistics_head",
  "logistics_volunteer",
  "custom",
]);

const scopeSchema = z
  .object({
    genders: z.array(z.enum(["boys", "girls"])).max(2).default([]),
    sports: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  })
  .default({ genders: [], sports: [] });

const grantSchema = z.object({
  email: z.email().max(254).optional(),
  emails: z.array(z.email().max(254)).min(1).max(200).optional(),
  name: z.string().trim().max(120).optional().default(""),
  role: roleEnum.default("custom"),
  permissions: z.array(permissionEnum).max(12).optional(),
  scope: scopeSchema.optional(),
}).refine((data) => Boolean(data.email || (data.emails && data.emails.length > 0)), {
  message: "Provide at least one email address.",
});

const patchSchema = z.object({
  email: z.email().max(254),
  action: z.enum(["revoke", "restore", "update"]).default("update"),
  name: z.string().trim().max(120).optional(),
  role: roleEnum.optional(),
  permissions: z.array(permissionEnum).max(12).optional(),
  scope: scopeSchema.optional(),
});

const deleteSchema = z.object({
  email: z.email().max(254),
});

function resolvePermissionsForRole(
  role: AdminRolePreset,
  explicit?: AdminPermission[]
): AdminPermission[] {
  if (explicit && explicit.length > 0) {
    return Array.from(new Set(explicit));
  }
  if (role === "custom") return [];
  return [...(ADMIN_ROLE_PRESETS[role]?.permissions ?? [])];
}

export async function GET(request: Request) {
  try {
    await authenticatedCommandUser(request, "manage_access");
  } catch (error) {
    return authError(error);
  }

  try {
    const col = await adminAccess();
    const docs = await col.find({}).sort({ updatedAt: -1, createdAt: -1 }).toArray();
    const entries = docs.map((d) =>
      serializeAdminAccessEntry(d as Record<string, unknown>)
    );
    const rootCount = (process.env.ADMIN_FIREBASE_UIDS ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean).length;

    return Response.json(
      { entries, rootCount },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return Response.json(
      { error: "Could not load access list" },
      { status: 503 }
    );
  }
}

export async function POST(request: Request) {
  let actor;
  try {
    actor = (await authenticatedCommandUser(request, "manage_access")).access;
  } catch (error) {
    return authError(error);
  }

  try {
    const body = grantSchema.parse(await readJson(request, 65536));
    const emailList = Array.from(
      new Set(
        [
          ...(body.email ? [body.email] : []),
          ...(body.emails ?? []),
        ].map((e) => e.trim().toLowerCase())
      )
    );
    const permissions = resolvePermissionsForRole(body.role, body.permissions);

    if (permissions.length === 0) {
      return Response.json(
        { error: "Select at least one permission or preset role." },
        { status: 400 }
      );
    }

    const scope = {
      genders: Array.from(new Set(body.scope?.genders ?? [])),
      sports: Array.from(
        new Set((body.scope?.sports ?? []).map((s) => s.trim().toUpperCase()))
      ),
    };

    const now = new Date();
    const col = await adminAccess();
    await col.bulkWrite(
      emailList.map((email) => ({
        updateOne: {
          filter: { email },
          update: {
            $set: {
              email,
              name: body.name || undefined,
              role: body.role,
              permissions,
              scope,
              status: "active",
              grantedBy: actor.email || actor.uid,
              updatedAt: now,
            },
            $unset: {
              revokedBy: "",
              revokedAt: "",
            },
            $setOnInsert: {
              createdAt: now,
            },
          },
          upsert: true,
        },
      }))
    );

    const savedList = await col.find({ email: { $in: emailList } }).toArray();
    const entries = savedList.map((doc) =>
      serializeAdminAccessEntry(doc as Record<string, unknown>)
    );
    return Response.json(
      {
        entry: entries[0] ?? null,
        entries,
        grantedCount: emailList.length,
      },
      { status: 201 }
    );
  } catch (error) {
    if (validationError(error)) return badInput(error);
    return Response.json(
      { error: "Could not grant access" },
      { status: 503 }
    );
  }
}

export async function PATCH(request: Request) {
  let actor;
  try {
    actor = (await authenticatedCommandUser(request, "manage_access")).access;
  } catch (error) {
    return authError(error);
  }

  try {
    const body = patchSchema.parse(await readJson(request, 16384));
    const email = body.email.trim().toLowerCase();

    if (email === actor.email.toLowerCase() && body.action === "revoke" && !actor.isRoot) {
      return Response.json(
        { error: "You cannot revoke your own active access." },
        { status: 400 }
      );
    }

    const col = await adminAccess();
    const existing = await col.findOne({ email });
    if (!existing) {
      return Response.json({ error: "Access entry not found" }, { status: 404 });
    }

    const now = new Date();
    const $set: Record<string, unknown> = { updatedAt: now };
    const $unset: Record<string, unknown> = {};

    if (body.action === "revoke") {
      $set.status = "revoked";
      $set.revokedBy = actor.email || actor.uid;
      $set.revokedAt = now;
    } else if (body.action === "restore") {
      $set.status = "active";
      $set.grantedBy = actor.email || actor.uid;
      $unset.revokedBy = "";
      $unset.revokedAt = "";
    }

    if (body.name !== undefined) {
      $set.name = body.name || undefined;
    }
    if (body.role !== undefined) {
      $set.role = body.role;
      if (!body.permissions) {
        $set.permissions = resolvePermissionsForRole(body.role);
      }
    }
    if (body.permissions !== undefined) {
      const validSet = new Set<string>(ALL_ADMIN_PERMISSIONS);
      const perms = Array.from(
        new Set(body.permissions.filter((p) => validSet.has(p)))
      );
      if (perms.length === 0) {
        return Response.json(
          { error: "Select at least one permission." },
          { status: 400 }
        );
      }
      $set.permissions = perms;
    }
    if (body.scope !== undefined) {
      $set.scope = {
        genders: Array.from(new Set(body.scope.genders)),
        sports: Array.from(
          new Set(body.scope.sports.map((s) => s.trim().toUpperCase()))
        ),
      };
    }

    await col.updateOne(
      { email },
      Object.keys($unset).length ? { $set, $unset } : { $set }
    );

    const updated = await col.findOne({ email });
    return Response.json({
      entry: updated
        ? serializeAdminAccessEntry(updated as Record<string, unknown>)
        : null,
    });
  } catch (error) {
    if (validationError(error)) return badInput(error);
    return Response.json(
      { error: "Could not update access" },
      { status: 503 }
    );
  }
}

export async function DELETE(request: Request) {
  let actor;
  try {
    actor = (await authenticatedCommandUser(request, "manage_access")).access;
  } catch (error) {
    return authError(error);
  }

  try {
    const body = deleteSchema.parse(await readJson(request, 4096));
    const email = body.email.trim().toLowerCase();

    if (email === actor.email.toLowerCase() && !actor.isRoot) {
      return Response.json(
        { error: "You cannot delete your own active access." },
        { status: 400 }
      );
    }

    const col = await adminAccess();
    const result = await col.deleteOne({ email });
    if (!result.deletedCount) {
      return Response.json({ error: "Access entry not found" }, { status: 404 });
    }
    return Response.json({ success: true });
  } catch (error) {
    if (validationError(error)) return badInput(error);
    return Response.json(
      { error: "Could not delete access entry" },
      { status: 503 }
    );
  }
}
