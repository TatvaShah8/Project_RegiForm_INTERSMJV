import "server-only";

export interface RootAdminEntry {
  uid: string;
  email: string;
  name?: string;
}

/**
 * ============================================================================
 * ROOT SUPER ADMIN ALLOWLIST (Server-Only)
 * ============================================================================
 * Anyone listed here gets FULL, un-revocable Super Admin access to:
 *   - Level 2 Command Dashboard (/ctrl-8d2f-4b9a-smjv-command-Z7qW3)
 *   - Access Control (can grant & revoke permissions for other team members)
 *   - Schedule Manager (Boys & Girls schedules)
 *   - Scoring Hub, Verification Desk (/admin/verification), & Support (/admin/support)
 *
 * HOW TO GIVE FULL ROOT ACCESS IN THIS FILE:
 *   1. Copy an existing `{ uid: "...", email: "...", name: "..." }` block below.
 *   2. Paste it inside `ROOT_ADMIN_ALLOWLIST`.
 *   3. Replace `uid` with the person's Firebase UID (from Firebase Console -> Authentication -> Users)
 *      and `email` with their Google/login email.
 *   4. Save, commit, push, and redeploy/restart the server.
 *
 * TIP: Once you are signed in to the Command Dashboard, you do NOT need to edit
 *      this file for normal coordinators/scorers — use the "Access Control" tab
 *      in the dashboard to grant or revoke scoped access by email anytime!
 * ============================================================================
 */
export const ROOT_ADMIN_ALLOWLIST: readonly RootAdminEntry[] = [
  {
    uid: "WbCr3JVhsCWwYMUoRZRwkHV2O2G3",
    email: "shahheet65@gmail.com",
    name: "Heet Shah (Root Super Admin)",
  },
];

export function isRootAdminUser(uid: string, email?: string | null): boolean {
  const envUids = (process.env.ADMIN_FIREBASE_UIDS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (envUids.includes(uid)) return true;

  const cleanEmail = (email ?? "").trim().toLowerCase();
  return ROOT_ADMIN_ALLOWLIST.some(
    (entry) =>
      entry.uid === uid ||
      (cleanEmail !== "" && entry.email.trim().toLowerCase() === cleanEmail)
  );
}
