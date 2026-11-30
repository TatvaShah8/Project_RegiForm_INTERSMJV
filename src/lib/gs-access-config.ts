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

{
  uid: "ywuWTF5vl4dmwL1MXuBO8jQvFHV2",
  email: "aummakim@gmail.com",
  mode: "partial",
  branches: ["sandhurst road, mumbai"],
  genders: ["male"],
  completedOnly: true,
},

{
  uid: "jquPXKpqFkOKaJLVqZIlkO2fqv83",
  email: "vrajshah1126@gmail.com",
  mode: "partial",
  branches: ["vallabh vidyanagar"],
  genders: ["male"],
  completedOnly: true,
},

{
  uid: "iKycOX7SKYdioVvNg0pBuMawXMu2",
  email: "rivavora05@gmail.com",
  mode: "partial",
  branches: ["vallabh vidyanagar"],
  genders: ["female"],
  completedOnly: true,
},

{
  uid: "bzf12DFEfGaSUkyKSN1A5aUqWhv2",
  email: "vidhiborana1812@gmail.com",
  mode: "partial",
  branches: ["surat"],
  genders: ["female"],
  completedOnly: true,
},

{
  uid: "0Eq1vfKbqcS2acdToGdqeHtt58r2",
  email: "shahdhara730@gmail.com",
  mode: "partial",
  branches: ["ahmedabad"],
  genders: ["female"],
  completedOnly: true,
},

{
  uid: "uzHYgBpJtUgbqD3zM6GKpdRBHDp1",
  email: "yugamvishalshah@gmail.com",
  mode: "partial",
  branches: ["ahmedabad"],
  genders: ["male"],
  completedOnly: true,
},

{
  uid: "n8Be2bCIPyNCJbfFd88DJM1pIHz1",
  email: "luniyaarya19@gmail.com",
  mode: "partial",
  branches: ["pune"],
  genders: ["female"],
  completedOnly: true,
},

{
  uid: "jUL7OxvBZVbHhKrDSUBNfLyrmHG2",
  email: "jainpadam444@gmail.com",
  mode: "partial",
  branches: ["pune"],
  genders: ["male"],
  completedOnly: true,
},

{
  uid: "2B94B1JFp3f7r33S6lPD81es36L2",
  email: "namansheth85@gmail.com",
  mode: "partial",
  branches: ["bhavnagar"],
  genders: ["male"],
  completedOnly: true,
},

{
  uid: "LcuICaBPMNbvrIXwYxborH4APZc2",
  email: "neeldoshi7383@gmail.com",
  mode: "partial",
  branches: ["andheri, mumbai"],
  genders: ["male"],
  completedOnly: true,
},

{
  uid: "WHXm4BTkVeaaqRkrnL20GC036UC2",
  email: "namanjain42844@gmail.com",
  mode: "partial",
  branches: ["vadodara"],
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
