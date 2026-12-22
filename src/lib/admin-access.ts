export type AdminPermission =
  | "manage_access"
  | "edit_schedule"
  | "manage_scoring"
  | "verify_registrations"
  | "manage_support"
  | "food_main"
  | "food_volunteer"
  | "logistics_head"
  | "logistics_volunteer";

export type AdminRolePreset =
  | "super_admin"
  | "schedule_manager"
  | "scorekeeper"
  | "verification_support"
  | "food_main_coordinator"
  | "food_volunteer_coordinator"
  | "logistics_head"
  | "logistics_volunteer"
  | "custom";

export type DivisionScope = "boys" | "girls";

export interface AdminScope {
  /** Empty array means all divisions */
  genders: DivisionScope[];
  /** Empty array means all sports */
  sports: string[];
}

export interface AdminAccessEntry {
  email: string;
  firebaseUid?: string;
  name?: string;
  role: AdminRolePreset;
  permissions: AdminPermission[];
  scope: AdminScope;
  status: "active" | "revoked";
  grantedBy?: string;
  revokedBy?: string;
  revokedAt?: string;
  lastActiveAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminAccessProfile {
  uid: string;
  email: string;
  name?: string;
  role: AdminRolePreset;
  permissions: AdminPermission[];
  scope: AdminScope;
  isRoot: boolean;
}

export const ADMIN_PERMISSION_INFO: Record<
  AdminPermission,
  { label: string; description: string }
> = {
  manage_access: {
    label: "Access Control",
    description: "Grant, edit, and revoke dashboard permissions for team members",
  },
  edit_schedule: {
    label: "Schedule Manager",
    description: "Edit match timings, pairings, venues, and live match statuses",
  },
  manage_scoring: {
    label: "Scoring Manager",
    description: "Enter and update live match scores and tournament points",
  },
  verify_registrations: {
    label: "Registration Verification",
    description: "Verify student profiles and print official ID passes",
  },
  manage_support: {
    label: "Support Desk",
    description: "View and resolve participant support tickets",
  },
  food_main: {
    label: "Main Food Coordinator",
    description: "Scan meal passes, view food stats, and edit the food menu",
  },
  food_volunteer: {
    label: "Volunteer Food Coordinator",
    description: "Scan participant passes during breakfast, lunch, and dinner",
  },
  logistics_head: {
    label: "Transport & Stay Head",
    description: "Scan passes, select routes/buses, and view all attendance logs",
  },
  logistics_volunteer: {
    label: "Transport & Stay Volunteer",
    description: "Scan participant passes for bus routes and accommodation",
  },
};

export const ALL_ADMIN_PERMISSIONS: AdminPermission[] = [
  "manage_access",
  "edit_schedule",
  "manage_scoring",
  "verify_registrations",
  "manage_support",
  "food_main",
  "food_volunteer",
  "logistics_head",
  "logistics_volunteer",
];

export const ADMIN_ROLE_PRESETS: Record<
  AdminRolePreset,
  { label: string; description: string; permissions: AdminPermission[] }
> = {
  super_admin: {
    label: "Super Admin",
    description: "Full control over access, schedules, scoring, verification, and support",
    permissions: [...ALL_ADMIN_PERMISSIONS],
  },
  schedule_manager: {
    label: "Schedule Manager",
    description: "Manage tournament fixtures, timings, venues, and match statuses",
    permissions: ["edit_schedule"],
  },
  scorekeeper: {
    label: "Scorekeeper",
    description: "Manage live match scores and results for assigned sports",
    permissions: ["manage_scoring"],
  },
  verification_support: {
    label: "Verification & Support",
    description: "Verify participant passes and handle support tickets",
    permissions: ["verify_registrations", "manage_support"],
  },
  food_main_coordinator: {
    label: "Main Food Coordinator",
    description: "Scan passes, view live plate counts, and edit the food menu",
    permissions: ["food_main", "food_volunteer"],
  },
  food_volunteer_coordinator: {
    label: "Volunteer Food Coordinator",
    description: "Scan passes and verify participant eligibility during meals",
    permissions: ["food_volunteer"],
  },
  logistics_head: {
    label: "Transport & Stay Head",
    description: "Full access to Transportation & Accommodation scanning and attendance logs",
    permissions: ["logistics_head", "logistics_volunteer"],
  },
  logistics_volunteer: {
    label: "Transport & Stay Volunteer",
    description: "Scan QR passes for Bus routes and Accommodation attendance",
    permissions: ["logistics_volunteer"],
  },
  custom: {
    label: "Custom Access",
    description: "Tailored combination of permissions and sport/division scope",
    permissions: [],
  },
};

export const SCHEDULE_ALL_SPORTS = [
  "CRICKET",
  "TABLE TENNIS",
  "BADMINTON",
  "CHESS",
  "VOLLEYBALL",
  "FOOTBALL",
  "CARROM",
  "TUG OF WAR",
  "KHO-KHO",
  "THROW BALL",
  "PICKLE BALL",
] as const;

export function isSuperAdminProfile(
  profile: Pick<AdminAccessProfile, "isRoot" | "role"> | null | undefined
): boolean {
  if (!profile) return false;
  return Boolean(profile.isRoot || profile.role === "super_admin");
}

export function hasAdminPermission(
  profile: Pick<AdminAccessProfile, "isRoot" | "permissions"> | null | undefined,
  permission: AdminPermission
): boolean {
  if (!profile) return false;
  if (profile.isRoot) return true;
  return profile.permissions.includes(permission);
}

export function canAccessDivision(
  profile: Pick<AdminAccessProfile, "isRoot" | "scope"> | null | undefined,
  division: DivisionScope
): boolean {
  if (!profile) return false;
  if (profile.isRoot) return true;
  if (!profile.scope.genders.length) return true;
  return profile.scope.genders.includes(division);
}

export function canAccessSport(
  profile: Pick<AdminAccessProfile, "isRoot" | "scope"> | null | undefined,
  sportName: string
): boolean {
  if (!profile) return false;
  if (profile.isRoot) return true;
  if (!profile.scope.sports.length) return true;
  const normalized = sportName.trim().toUpperCase();
  return profile.scope.sports.some((s) => s.trim().toUpperCase() === normalized);
}
