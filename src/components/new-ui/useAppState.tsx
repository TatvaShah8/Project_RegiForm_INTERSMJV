"use client";

import { useCallback, useContext, useEffect, useMemo, useRef, useState, createContext, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  applyResultsToMatches,
  EMPTY_RESULTS,
  fetchResultsJson,
  type HydratedMatch,
  type ResultsPayload,
} from "@/data/new-ui/results";
import {
  MATCHES,
  type Category,
  type DayId,
  type SportId,
} from "@/data/new-ui/schedule";
import { SPORTS_BY_ID } from "@/data/new-ui/sports";
import type { PlayerProfile } from "@/utils/new-ui/auth";
import { getNewUiMatchHref } from "@/utils/new-ui/matchLink";
import { formatAmPm, getActiveIstDay, getMatchStatus, toIstMs } from "@/utils/new-ui/time";
import { useRegister } from "@/lib/store";
import { fullName } from "@/lib/fest";

export type ViewId =
  | "home"
  | "live"
  | "fixtures"
  | "table"
  | "sports"
  | "sport-detail"
  | "rules"
  | "register"
  | "login"
  | "dashboard"
  | "venues"
  | "meals"
  | "explore"
  | "contact"
  | "about"
  | "updates"
  | "styleguide";

export interface NavigateOptions {
  category?: Category;
  sport?: SportId;
  ruleTab?: "general" | SportId;
  rulePdf?: Category | null;
  day?: DayId | "all";
  venue?: string;
  fixtureSport?: SportId | "all";
  onlyMyTeam?: boolean;
}

export type ThemeMode = "light" | "dark";

interface AppContextValue {
  view: ViewId;
  navigate: (next: ViewId, opts?: NavigateOptions) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  category: Category;
  setCategory: (cat: Category) => void;
  selectedSport: SportId;
  setSelectedSport: (sport: SportId) => void;
  ruleTab: "general" | SportId;
  setRuleTab: (tab: "general" | SportId) => void;
  rulePdfDiv: Category | null;
  setRulePdfDiv: (div: Category | null) => void;
  fixtureDay: DayId | "all";
  setFixtureDay: (day: DayId | "all") => void;
  fixtureSport: SportId | "all";
  setFixtureSport: (sport: SportId | "all") => void;
  fixtureVenue: string;
  setFixtureVenue: (venue: string) => void;
  myTeam: string;
  setMyTeam: (team: string) => void;
  onlyMyTeam: boolean;
  setOnlyMyTeam: (v: boolean) => void;
  reminders: Set<string>;
  autoReminderIds: Set<string>;
  toggleReminder: (matchId: string) => void;
  notificationPermission: NotificationPermission | "unsupported";
  requestNotificationPermission: () => Promise<NotificationPermission | "unsupported">;
  liveAlertBanner: { match: HydratedMatch; reason: "15m" | "live" } | null;
  dismissLiveAlertBanner: () => void;
  player: PlayerProfile | null;
  setPlayer: (p: PlayerProfile | null) => void;
  nowMs: number;
  resultsPayload: ResultsPayload;
  matches: HydratedMatch[];
  statusMessage: string;
  announce: (msg: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function pathnameToView(pathname: string): ViewId {
  if (pathname === "/" || pathname === "/home") return "home";
  if (pathname.startsWith("/live")) return "live";
  if (pathname.startsWith("/schedule")) return "fixtures";
  if (pathname.startsWith("/standings")) return "table";
  if (pathname.startsWith("/sports")) return "sports";
  if (pathname.startsWith("/rules")) return "rules";
  if (pathname.startsWith("/register")) return "register";
  if (pathname.startsWith("/venues")) return "venues";
  if (pathname.startsWith("/meals")) return "meals";
  if (pathname.startsWith("/explore")) return "explore";
  if (pathname.startsWith("/contact")) return "contact";
  if (pathname.startsWith("/about")) return "about";
  if (pathname.startsWith("/updates")) return "updates";
  return "home";
}

const MANUAL_REMINDERS_KEY = "smjv26.manualReminders";
const DISMISSED_AUTO_REMINDERS_KEY = "smjv26.dismissedAutoReminders";
const NOTIFIED_MATCHES_KEY = "smjv26.notifiedMatches";

function readStringSet(key: string): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.filter((v): v is string => typeof v === "string")) : new Set();
  } catch {
    return new Set();
  }
}

function writeStringSet(key: string, set: Set<string>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(Array.from(set)));
  } catch {
    // ignore
  }
}

function normalizeSportId(raw: string): SportId | null {
  const k = raw.trim().toLowerCase().replace(/[\s_-]+/g, "");
  const map: Record<string, SportId> = {
    cricket: "cricket",
    football: "football",
    volleyball: "volleyball",
    throwball: "throwball",
    khokho: "khokho",
    tug: "tug",
    tugofwar: "tug",
    badminton: "badminton",
    tt: "tt",
    tabletennis: "tt",
    pickleball: "pickleball",
    carrom: "carrom",
    chess: "chess",
  };
  return map[k] ?? null;
}

function mapBranchToScheduleTeam(branch?: string | null): string {
  if (!branch) return "";
  const b = branch.trim().toLowerCase();
  if (b.includes("vadodara")) return "Vadodara";
  if (b.includes("ahmedabad")) return "Ahmedabad";
  if (b.includes("vallabh") || b === "vvn") return "VVN";
  if (b.includes("pune")) return "Pune";
  if (b.includes("surat")) return "Surat";
  if (b.includes("bhavnagar")) return "Bhavnagar";
  if (b.includes("andheri")) return "Andheri";
  if (b.includes("sandhurst")) return "Sandhurst";
  return "";
}

function readStoredTheme(): ThemeMode {
  if (typeof window === "undefined") return "light";
  try {
    const raw = window.localStorage.getItem("smjv26.theme");
    if (raw === "dark" || raw === '"dark"') return "dark";
    if (raw === "light" || raw === '"light"') return "light";
  } catch {
    // ignore
  }
  return "light";
}

export function AppProvider({
  children,
  initialCategory = "boys",
  onOpenLogin,
  onOpenIdPass,
}: {
  children: ReactNode;
  initialCategory?: Category;
  onOpenLogin?: () => void;
  onOpenIdPass?: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const s = useRegister();

  const view = pathnameToView(pathname);
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [category, setCategoryState] = useState<Category>(initialCategory);

  const setCategory = useCallback((nextCat: Category) => {
    setCategoryState(nextCat);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem("smjv26.category", nextCat);
      } catch {
        // ignore
      }
    }
  }, []);
  const [selectedSport, setSelectedSport] = useState<SportId>("cricket");
  const [ruleTab, setRuleTab] = useState<"general" | SportId>("general");
  const [rulePdfDiv, setRulePdfDiv] = useState<Category | null>(null);
  const [fixtureDay, setFixtureDay] = useState<DayId | "all">(() =>
    getActiveIstDay(Date.now())
  );
  const [fixtureSport, setFixtureSport] = useState<SportId | "all">("all");
  const [fixtureVenue, setFixtureVenue] = useState<string>("all");
  const [myTeam, setMyTeam] = useState<string>("");
  const [onlyMyTeam, setOnlyMyTeam] = useState<boolean>(false);
  const [manualReminders, setManualReminders] = useState<Set<string>>(() => new Set());
  const [dismissedAutoReminders, setDismissedAutoReminders] = useState<Set<string>>(() => new Set());
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | "unsupported">("unsupported");
  const [liveAlertBanner, setLiveAlertBanner] = useState<{ match: HydratedMatch; reason: "15m" | "live" } | null>(null);
  const notifiedKeysRef = useRef<Set<string>>(new Set());
  const lastAlertCheckMinuteRef = useRef<number>(-1);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [resultsPayload, setResultsPayload] = useState<ResultsPayload>(EMPTY_RESULTS);
  const [statusMessage, setStatusMessage] = useState<string>("");

  // Sync theme, stored reminders, and notification permission
  useEffect(() => {
    const stored = readStoredTheme();
    setTheme(stored);
    setManualReminders(readStringSet(MANUAL_REMINDERS_KEY));
    setDismissedAutoReminders(readStringSet(DISMISSED_AUTO_REMINDERS_KEY));
    notifiedKeysRef.current = readStringSet(NOTIFIED_MATCHES_KEY);
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotificationPermission(Notification.permission);
    }
    if (typeof window !== "undefined") {
      const isLockedDivisionRoute =
        pathname.startsWith("/schedule/boys") ||
        pathname.startsWith("/schedule/girls") ||
        pathname.startsWith("/rules/boys") ||
        pathname.startsWith("/rules/girls");
      if (!isLockedDivisionRoute) {
        const params = new URLSearchParams(window.location.search);
        const divParam = params.get("division");
        if (divParam === "girls" || divParam === "boys") {
          setCategoryState(divParam);
        } else {
          try {
            const savedCat = window.localStorage.getItem("smjv26.category");
            if (savedCat === "girls" || savedCat === "boys") {
              setCategoryState(savedCat);
            }
          } catch {}
        }
      }
    }
  }, [pathname]);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-theme", theme);
      try {
        window.localStorage.setItem("smjv26.theme", theme);
      } catch {
        // ignore
      }
    }
  }, [theme]);

  // Sync logged-in student from Zustand store
  const player: PlayerProfile | null = useMemo(() => {
    if (!s._hasHydrated || !s.completed || !s.firstName) return null;
    const normalizedSports = [...(s.outdoor || []), ...(s.indoor || [])]
      .map(normalizeSportId)
      .filter((id): id is SportId => id !== null);
    return {
      name: fullName(s) || "SMJVian",
      firstName: s.firstName || "",
      hostel: s.branch || "SMJV",
      category: s.gender === "FEMALE" ? "girls" : "boys",
      sports: Array.from(new Set(normalizedSports)),
      passId: s.passNo || s.grNo || "#SMJV",
      gr: s.grNo || "",
      division: s.gender === "FEMALE" ? "girls" : "boys",
      tshirt: s.tshirt || "",
      photo: s.photo || "",
    };
  }, [s]);

  // Auto-sync myTeam from the logged-in player's ID card hostel branch
  useEffect(() => {
    if (player?.hostel) {
      const mapped = mapBranchToScheduleTeam(player.hostel);
      if (mapped) {
        setMyTeam((prev) => prev || mapped);
      }
    } else if (s._hasHydrated && !s.completed) {
      setMyTeam("");
      setOnlyMyTeam(false);
    }
  }, [player?.hostel, s._hasHydrated, s.completed]);

  const setPlayer = useCallback(() => {
    // Managed by StudentAuthModal + Zustand store
  }, []);

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let active = true;
    let loading = false;
    const load = async () => {
      if (loading || document.hidden) return;
      loading = true;
      const payload = await fetchResultsJson();
      loading = false;
      if (active && payload) setResultsPayload(payload);
    };
    void load();
    document.addEventListener("visibilitychange", load);
    const poll = setInterval(load, view === "live" || view === "home" ? 5000 : 15000);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", load);
      clearInterval(poll);
    };
  }, [view]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const matches = useMemo(
    () => applyResultsToMatches(MATCHES, resultsPayload),
    [resultsPayload]
  );

  const autoReminderIds = useMemo(() => {
    if (!player || !player.sports || player.sports.length === 0) return new Set<string>();
    const sportSet = new Set(player.sports);
    const ids = new Set<string>();
    for (const m of matches) {
      if (m.category === player.division && sportSet.has(m.sport) && !dismissedAutoReminders.has(m.id)) {
        ids.add(m.id);
      }
    }
    return ids;
  }, [dismissedAutoReminders, matches, player]);

  const reminders = useMemo(() => {
    const merged = new Set<string>(manualReminders);
    autoReminderIds.forEach((id) => merged.add(id));
    return merged;
  }, [autoReminderIds, manualReminders]);

  const requestNotificationPermission = useCallback(async (): Promise<NotificationPermission | "unsupported"> => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setNotificationPermission("unsupported");
      return "unsupported";
    }
    try {
      const perm = await Notification.requestPermission();
      setNotificationPermission(perm);
      return perm;
    } catch {
      return notificationPermission;
    }
  }, [notificationPermission]);

  const toggleReminder = useCallback(
    (matchId: string) => {
      if (autoReminderIds.has(matchId)) {
        setDismissedAutoReminders((prev) => {
          const next = new Set(prev);
          next.add(matchId);
          writeStringSet(DISMISSED_AUTO_REMINDERS_KEY, next);
          return next;
        });
        return;
      }
      if (dismissedAutoReminders.has(matchId)) {
        setDismissedAutoReminders((prev) => {
          const next = new Set(prev);
          next.delete(matchId);
          writeStringSet(DISMISSED_AUTO_REMINDERS_KEY, next);
          return next;
        });
        return;
      }
      setManualReminders((prev) => {
        const next = new Set(prev);
        if (next.has(matchId)) next.delete(matchId);
        else next.add(matchId);
        writeStringSet(MANUAL_REMINDERS_KEY, next);
        return next;
      });
    },
    [autoReminderIds, dismissedAutoReminders]
  );

  const dismissLiveAlertBanner = useCallback(() => setLiveAlertBanner(null), []);

  // Check for upcoming (<=15m) or live matches among reminded & auto-selected sports matches
  useEffect(() => {
    if (reminders.size === 0) return;
    const currentMinute = Math.floor(nowMs / 30000);
    if (currentMinute === lastAlertCheckMinuteRef.current) return;
    lastAlertCheckMinuteRef.current = currentMinute;

    for (const match of matches) {
      if (!reminders.has(match.id)) continue;
      const status = getMatchStatus(match, nowMs);
      const startMs = toIstMs(match.day, match.time);
      const diffMin = (startMs - nowMs) / 60000;
      let phase: "15m" | "live" | null = null;
      if (diffMin > 0 && diffMin <= 15) phase = "15m";
      else if (status === "live") phase = "live";
      if (!phase) continue;

      const key = `${match.id}:${phase}`;
      if (notifiedKeysRef.current.has(key)) continue;

      notifiedKeysRef.current.add(key);
      writeStringSet(NOTIFIED_MATCHES_KEY, notifiedKeysRef.current);
      setLiveAlertBanner({ match, reason: phase });

      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
        const sportName = SPORTS_BY_ID[match.sport]?.name ?? match.sport;
        const label = phase === "live" ? "LIVE NOW" : `Starts in ${Math.max(1, Math.ceil(diffMin))} min`;
        try {
          const notif = new Notification(`${match.a} v ${match.b} (${sportName})`, {
            body: `${label} · ${match.venue} · ${formatAmPm(match.time)}`,
            icon: "/smjv-logo.png",
            tag: `smjv-${key}`,
          });
          notif.onclick = () => {
            window.focus();
            router.push(getNewUiMatchHref(match));
            notif.close();
          };
        } catch {
          // ignore browsers blocking constructor outside SW
        }
      }
      break;
    }
  }, [matches, nowMs, reminders, router]);

  const announce = useCallback((msg: string) => setStatusMessage(msg), []);

  const navigate = useCallback(
    (next: ViewId, opts?: NavigateOptions) => {
      if (opts?.category) setCategory(opts.category);
      if (opts?.sport) setSelectedSport(opts.sport);
      if (opts?.ruleTab) setRuleTab(opts.ruleTab);
      if (opts?.rulePdf !== undefined) setRulePdfDiv(opts.rulePdf);
      if (opts?.day !== undefined) setFixtureDay(opts.day);
      if (opts?.venue !== undefined) setFixtureVenue(opts.venue);
      if (opts?.fixtureSport !== undefined) setFixtureSport(opts.fixtureSport);
      if (opts?.onlyMyTeam !== undefined) setOnlyMyTeam(opts.onlyMyTeam);

      if (next === "login") {
        onOpenLogin?.();
        return;
      }
      if (next === "dashboard") {
        onOpenIdPass?.();
        return;
      }

      const targetCategory = opts?.category ?? category;
      const routeMap: Record<ViewId, string> = {
        home: "/",
        live: "/live",
        fixtures: targetCategory === "girls" ? "/schedule/girls" : "/schedule/boys",
        table: "/standings",
        sports: "/sports",
        "sport-detail": opts?.sport ? `/sports?sport=${opts.sport}` : "/sports",
        rules: targetCategory === "girls" ? "/rules/girls" : "/rules/boys",
        register: "/register",
        login: "/",
        dashboard: "/",
        venues: "/venues",
        meals: "/meals",
        explore: "/explore",
        contact: "/contact",
        about: "/about",
        updates: "/updates",
        styleguide: "/",
      };

      const target = routeMap[next] || "/";
      router.push(target);
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [category, onOpenIdPass, onOpenLogin, router, setCategory]
  );

  const value: AppContextValue = {
    view,
    navigate,
    theme,
    toggleTheme,
    category,
    setCategory,
    selectedSport,
    setSelectedSport,
    ruleTab,
    setRuleTab,
    rulePdfDiv,
    setRulePdfDiv,
    fixtureDay,
    setFixtureDay,
    fixtureSport,
    setFixtureSport,
    fixtureVenue,
    setFixtureVenue,
    myTeam,
    setMyTeam,
    onlyMyTeam,
    setOnlyMyTeam,
    reminders,
    autoReminderIds,
    toggleReminder,
    notificationPermission,
    requestNotificationPermission,
    liveAlertBanner,
    dismissLiveAlertBanner,
    player,
    setPlayer,
    nowMs,
    resultsPayload,
    matches,
    statusMessage,
    announce,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppState(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useAppState must be used inside AppProvider");
  }
  return ctx;
}
