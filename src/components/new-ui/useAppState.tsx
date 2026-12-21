"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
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
import type { PlayerProfile } from "@/utils/new-ui/auth";
import { getActiveIstDay } from "@/utils/new-ui/time";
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
  toggleReminder: (matchId: string) => void;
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
  const [category, setCategory] = useState<Category>(initialCategory);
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
  const [reminders, setReminders] = useState<Set<string>>(() => new Set());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [resultsPayload, setResultsPayload] = useState<ResultsPayload>(EMPTY_RESULTS);
  const [statusMessage, setStatusMessage] = useState<string>("");

  // Sync theme with documentElement
  useEffect(() => {
    const stored = readStoredTheme();
    setTheme(stored);
  }, []);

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
    return {
      name: fullName(s) || "SMJVian",
      firstName: s.firstName || "",
      hostel: s.branch || "SMJV",
      category: s.gender === "FEMALE" ? "girls" : "boys",
      sports: [...(s.outdoor || []), ...(s.indoor || [])] as SportId[],
      passId: s.passNo || s.grNo || "#SMJV",
      gr: s.grNo || "",
      division: s.gender === "FEMALE" ? "girls" : "boys",
      tshirt: s.tshirt || "",
      photo: s.photo || "",
    };
  }, [s]);

  const setPlayer = useCallback(() => {
    // Managed by StudentAuthModal + Zustand store
  }, []);

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const payload = await fetchResultsJson();
      if (active && payload) setResultsPayload(payload);
    };
    void load();
    const poll = setInterval(load, view === "live" || view === "home" ? 5000 : 15000);
    return () => {
      active = false;
      clearInterval(poll);
    };
  }, [view]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const toggleReminder = useCallback((matchId: string) => {
    setReminders((prev) => {
      const next = new Set(prev);
      if (next.has(matchId)) next.delete(matchId);
      else next.add(matchId);
      return next;
    });
  }, []);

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

      const routeMap: Record<ViewId, string> = {
        home: "/",
        live: "/live",
        fixtures: "/schedule",
        table: "/standings",
        sports: "/sports",
        "sport-detail": opts?.sport ? `/sports?sport=${opts.sport}` : "/sports",
        rules: "/rules",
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
    [onOpenIdPass, onOpenLogin, router]
  );

  const matches = useMemo(
    () => applyResultsToMatches(MATCHES, resultsPayload),
    [resultsPayload]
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
    toggleReminder,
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
