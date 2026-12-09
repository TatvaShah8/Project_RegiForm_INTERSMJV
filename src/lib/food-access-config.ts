import "server-only";

export type FoodCoordinatorLevel = "main" | "volunteer";

export interface FoodAccessEntry {
  email: string;
  uid?: string;
  name?: string;
  level: FoodCoordinatorLevel;
}

/**
 * ============================================================================
 * FOOD COORDINATORS ALLOWLIST (Server-Only)
 * ============================================================================
 * Manage access for the Food Scanner & Menu Portal (/fd-5e8c-2a4f-food-counter-91mR4) right here in code,
 * OR use the "Food Coordinators" tab in the Admin Command Dashboard
 * (/ctrl-8d2f-4b9a-smjv-command-Z7qW3).
 *
 * TWO LEVELS:
 *   - "main"      -> Main Food Coordinator: can EDIT the food menu + SCAN passes + view counts
 *   - "volunteer" -> Volunteer Food Coordinator: can ONLY SCAN passes + view current meal count
 *
 * HOW TO GIVE ACCESS IN THIS FILE:
 *   1. Copy `{ email: "...", name: "...", level: "volunteer" }` below.
 *   2. Paste it inside `FOOD_ACCESS_ALLOWLIST`.
 *   3. Set `email` to their Google/login email (lowercase). `uid` is optional.
 *   4. Set `level` to `"main"` or `"volunteer"`.
 *   5. Save, commit, push, and restart/redeploy the server.
 *
 * NOTE: Root Super Admins (from ADMIN_FIREBASE_UIDS / admin-root-config.ts)
 *       automatically have "main" food coordinator access.
 * ============================================================================
 */
export const FOOD_ACCESS_ALLOWLIST: readonly FoodAccessEntry[] = [
  {
    email: "shahheet65@gmail.com",
    uid: "WbCr3JVhsCWwYMUoRZRwkHV2O2G3",
    name: "Heet Shah (Main Food Coordinator)",
    level: "main",
  },
];

export function findFoodAllowlistEntry(
  uid?: string | null,
  email?: string | null
): FoodAccessEntry | null {
  const cleanEmail = (email ?? "").trim().toLowerCase();
  return (
    FOOD_ACCESS_ALLOWLIST.find(
      (entry) =>
        (uid && entry.uid && entry.uid === uid) ||
        (cleanEmail !== "" && entry.email.trim().toLowerCase() === cleanEmail)
    ) ?? null
  );
}
