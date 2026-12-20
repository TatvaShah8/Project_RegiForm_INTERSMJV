export type LogisticsMode = "transportation" | "accommodation";
export type TransportDirection = "morning" | "evening";
export type AccommodationAction = "checkin" | "checkout";
export type LogisticsRoleLevel = "head" | "volunteer";

export const BUS_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

export interface TransportRouteOption {
  id: string;
  label: string;
  direction: TransportDirection;
}

export const TRANSPORT_ROUTES: TransportRouteOption[] = [
  // Morning: To Sama Sports Complex
  { id: "morning_bus_depot", label: "Bus Depot → Sama Sports Complex", direction: "morning" },
  { id: "morning_hostel", label: "Hostel → Sama Sports Complex", direction: "morning" },
  { id: "morning_omkar_tirth", label: "Omkar Tirth → Sama Sports Complex", direction: "morning" },
  { id: "morning_trimandir", label: "Trimandir → Sama Sports Complex", direction: "morning" },
  { id: "morning_vernama_tirth", label: "Vernama Tirth → Sama Sports Complex", direction: "morning" },
  { id: "morning_bhayli", label: "Bhayli → Sama Sports Complex", direction: "morning" },
  // Evening: Return from Sama Sports Complex
  { id: "evening_bus_depot", label: "Sama Sports Complex → Bus Depot", direction: "evening" },
  { id: "evening_hostel", label: "Sama Sports Complex → Hostel", direction: "evening" },
  { id: "evening_omkar_tirth", label: "Sama Sports Complex → Omkar Tirth", direction: "evening" },
  { id: "evening_trimandir", label: "Sama Sports Complex → Trimandir", direction: "evening" },
  { id: "evening_vernama_tirth", label: "Sama Sports Complex → Vernama Tirth", direction: "evening" },
  { id: "evening_bhayli", label: "Sama Sports Complex → Bhayli", direction: "evening" },
];

export interface LogisticsScanStudent {
  passNo: string;
  grNo: string;
  name: string;
  branch: string;
  gender: string;
  role: string;
  photoUrl: string | null;
}

export interface LogisticsLogEntry {
  id: string;
  date: string;
  mode: LogisticsMode;
  direction?: TransportDirection;
  route?: string;
  busNumber?: number;
  accommodationAction?: AccommodationAction;
  passId: string;
  studentName: string;
  grNo: string;
  branch: string;
  gender: string;
  role: string;
  photoUrl: string | null;
  scannedAt: string;
  scannedByEmail: string;
  scannedByName: string;
}
