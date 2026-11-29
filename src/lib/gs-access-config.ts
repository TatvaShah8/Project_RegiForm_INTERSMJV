import "server-only";

export interface GsAccessEntry {
  uid: string;
  email: string;
  mode: "full" | "partial";
  branches?: string[];
  genders?: string[];
  sports?: string[];
  completedOnly?: boolean;
}

/**
 * Server-only allowlist for Hostel Database (/admin/gs-dashboard) access.
 * Never import this file into a client component.
 *
 * Add Firebase UID + email + allowed scope here.
 * - mode: "full" -> sees all synced registrations
 * - mode: "partial" -> restricted to the listed branches / genders / sports / completedOnly
 */
export const GS_ACCESS_ALLOWLIST: readonly GsAccessEntry[] = [
  {
    uid: "WbCr3JVhsCWwYMUoRZRwkHV2O2G3",
    email: "shahheet65@gmail.com",
    mode: "full",
  },

  {
  uid: "4QYKgyDlniWmY5TUzB3Ty0ERWnM2",
  email: "vanshushah5012@gmail.com",
  mode: "partial",
  genders: ["female"],
  completedOnly: true,
},

{
  uid: "JRdEsbJYEQgLIT4PXSsJ6Txl3nV2",
  email: "siddhijain.2906@gmail.com",
  mode: "partial",
  genders: ["female"],
  completedOnly: true,
},

{
  uid: "9Z104kUxeIQeHyGORNkfOyvF3ga2",
  email: "dharmshah664@gmail.com",
  mode: "partial",
  genders: ["male"],
  completedOnly: true,
},
  // Example partial-access entry:
  // {
  //   uid: "ANOTHER_FIREBASE_UID",
  //   email: "coordinator@example.com",
  //   mode: "partial",
  //   branches: ["vadodara"],
  //   genders: ["male"],
  //   sports: ["cricket"],
  //   completedOnly: true,
  // },
];

export function findGsAllowlistEntry(
  uid?: string | null,
  email?: string | null
): GsAccessEntry | null {
  const cleanUid = (uid ?? "").trim();
  const cleanEmail = (email ?? "").trim().toLowerCase();
  if (!cleanUid || !cleanEmail) return null;

  return (
    GS_ACCESS_ALLOWLIST.find(
      (entry) =>
        entry.uid.trim() === cleanUid &&
        entry.email.trim().toLowerCase() === cleanEmail
    ) ?? null
  );
}
