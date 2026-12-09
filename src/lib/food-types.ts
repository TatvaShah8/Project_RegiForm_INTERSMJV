export type MealType = "breakfast" | "lunch" | "dinner";

export type FoodRoleLevel = "main" | "volunteer";

export const MEAL_LABELS: Record<MealType, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
};

export const FOOD_DATES = [
  { value: "2026-12-24", label: "24 Dec (Day 1)" },
  { value: "2026-12-25", label: "25 Dec (Day 2)" },
  { value: "2026-12-26", label: "26 Dec (Day 3)" },
] as const;

export interface FoodRosterEntry {
  passId: string;
  grNo?: string;
  name: string;
  branch: string;
  gender: string;
  category: string; // e.g. "SPORTS", "CULTURAL", "DIAMOND · TRUSTEE"
  photoUrl?: string;
  isVerified: boolean;
}

export interface FoodScanLogEntry {
  passId: string;
  name: string;
  branch: string;
  category: string;
  photoUrl?: string;
  date: string;
  meal: MealType;
  scannedAt: string;
  scannedBy: string;
  scannedByName?: string;
}

export interface FoodScanResponse {
  outcome: "granted" | "already_scanned" | "invalid";
  message: string;
  participant?: FoodRosterEntry;
  existingLog?: {
    scannedAt: string;
    scannedBy: string;
    scannedByName?: string;
  };
  mealCounts?: Record<MealType, number>;
}

export interface FoodMenuItem {
  date: string;
  meal: MealType;
  items: string[];
  timing?: string;
  note?: string;
  updatedAt?: string;
  updatedBy?: string;
}
