"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  KeyRound,
  Lock,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react";
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  type User,
} from "firebase/auth";
import { auth } from "@/lib/firebase";
import {
  loginWithEmailPassword,
  logoutFirebase,
  signInWithGoogle,
} from "@/lib/auth-service";
import { useRegister } from "@/lib/store";
import { useFestQr, IdPass } from "@/components/register/IdPass";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { getSportMaxPlayers, isQuotaExemptBranch } from "@/lib/fest";

interface SyncStatusRow {
  sync_name?: string;
  status?: string | null;
  last_successful_sync?: string | null;
  last_caught_up_at?: string | null;
  last_checkpoint_at?: string | null;
  last_event_at?: string | null;
  last_heartbeat_at?: string | null;
  updated_at?: string | null;
}

interface GsRegistrationRow {
  mongo_id: string;
  firstName: string | null;
  middleName: string | null;
  surname: string | null;
  grnumber: string | null;
  registrationStatus: string | null;
  branch: string | null;
  branch_id: string | null;
  gender: string | null;
  role: string | null;
  alsoParticipatesInCultural: string | null;
  outdoorSports: string | null;
  indoorSports: string | null;
  jerseyNumber: number | string | null;
  tshirt: string | null;
  waist: string | null;
  source_updated_at: string | null;
  synced_at: string | null;
}

interface GsSummary {
  total: number;
  completed: number;
  sports: number;
  cultural: number;
  boys: number;
  girls: number;
}

interface GsAccessScope {
  mode: "full" | "partial";
  branches: string[];
  genders: string[];
  sports: string[];
  completedOnly: boolean;
}

function formatDateTime(value?: string | null) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function parseSportsList(value?: string | null): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s.toLowerCase() !== "none");
}

export function GsDashboardView() {
  const s = useRegister();
  const qr = useFestQr();
  const { toast } = useToast();
  const [idPassOpen, setIdPassOpen] = React.useState(false);

  const [user, setUser] = React.useState<User | null>(null);
  const [authReady, setAuthReady] = React.useState(false);

  /* Sign-in form state */
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [authBusy, setAuthBusy] = React.useState(false);
  const [authErr, setAuthErr] = React.useState("");

  /* Dashboard data */
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const [syncStatus, setSyncStatus] = React.useState<SyncStatusRow | null>(null);
  const [accessScope, setAccessScope] = React.useState<GsAccessScope | null>(null);
  const [summary, setSummary] = React.useState<GsSummary>({
    total: 0,
    completed: 0,
    sports: 0,
    cultural: 0,
    boys: 0,
    girls: 0,
  });
  const [rows, setRows] = React.useState<GsRegistrationRow[]>([]);

  /* Security gate state */
  const [gateChecking, setGateChecking] = React.useState(false);
  const [gateDenied, setGateDenied] = React.useState("");
  const [needsReauth, setNeedsReauth] = React.useState(false);
  const [pinConfigured, setPinConfigured] = React.useState<boolean | null>(null);
  const [unlockToken, setUnlockToken] = React.useState<string | null>(null);
  const [reauthPassword, setReauthPassword] = React.useState("");
  const [pinInput, setPinInput] = React.useState("");
  const [confirmPinInput, setConfirmPinInput] = React.useState("");
  const [acceptedConfidentiality, setAcceptedConfidentiality] = React.useState(false);
  const [gateBusy, setGateBusy] = React.useState(false);
  const [gateError, setGateError] = React.useState("");

  /* Filters */
  const [search, setSearch] = React.useState("");
  const [branchFilter, setBranchFilter] = React.useState("all");
  const [genderFilter, setGenderFilter] = React.useState("all");
  const [roleFilter, setRoleFilter] = React.useState("all");
  const [sportFilter, setSportFilter] = React.useState("all");

  React.useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setUnlockToken(null);
      setGateDenied("");
      setGateError("");
      setNeedsReauth(false);
      setPinConfigured(null);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const checkGate = React.useCallback(async (activeUser: User) => {
    setGateChecking(true);
    setGateDenied("");
    setGateError("");
    try {
      const token = await activeUser.getIdToken(true);
      const res = await fetch("/api/gs-dashboard/gate", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setGateDenied(data.error || "You are not authorized to access Hostel Database.");
        return;
      }
      setNeedsReauth(Boolean(data.needsReauth));
      setPinConfigured(Boolean(data.pinConfigured));
    } catch {
      setGateDenied("Security check failed. Please try again.");
    } finally {
      setGateChecking(false);
    }
  }, []);

  const fetchDashboard = React.useCallback(
    async (activeUser: User, activeUnlockToken?: string | null) => {
      const uToken = activeUnlockToken ?? unlockToken;
      if (!uToken) return;
      setLoading(true);
      setError("");
      try {
        const token = await activeUser.getIdToken(true);
        const res = await fetch("/api/gs-dashboard", {
          headers: {
            Authorization: `Bearer ${token}`,
            "X-GS-Unlock-Token": uToken,
          },
          cache: "no-store",
        });
        const data = await res.json().catch(() => ({}));
        if (res.status === 403 && (data.code === "REAUTH_REQUIRED" || data.code === "PIN_REQUIRED")) {
          setUnlockToken(null);
          await checkGate(activeUser);
          return;
        }
        if (!res.ok) {
          throw new Error(data.error || "Unable to load Hostel Database.");
        }
        setAccessScope(data.accessScope ?? null);
        setSyncStatus(data.syncStatus ?? null);
        setSummary(
          data.summary ?? {
            total: 0,
            completed: 0,
            sports: 0,
            cultural: 0,
            boys: 0,
            girls: 0,
          }
        );
        setRows(Array.isArray(data.rows) ? data.rows : []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load dashboard.");
      } finally {
        setLoading(false);
      }
    },
    [unlockToken, checkGate]
  );

  React.useEffect(() => {
    if (!user) return;
    if (!unlockToken) {
      checkGate(user);
    } else {
      fetchDashboard(user, unlockToken);
    }
  }, [user, unlockToken, checkGate, fetchDashboard]);

  const branchOptions = React.useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) {
      if (r.branch) set.add(r.branch);
    }
    return [...set].sort();
  }, [rows]);

  const sportOptions = React.useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) {
      for (const s of [...parseSportsList(r.outdoorSports), ...parseSportsList(r.indoorSports)]) {
        set.add(s);
      }
    }
    return [...set].sort();
  }, [rows]);

  const filteredRows = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (branchFilter !== "all" && r.branch !== branchFilter) return false;
      if (genderFilter !== "all" && r.gender !== genderFilter) return false;
      if (roleFilter !== "all" && r.role !== roleFilter) return false;
      if (sportFilter !== "all") {
        const rowSports = [...parseSportsList(r.outdoorSports), ...parseSportsList(r.indoorSports)];
        if (!rowSports.includes(sportFilter)) return false;
      }
      if (!q) return true;
      const fullName = [r.firstName, r.middleName, r.surname]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return (
        fullName.includes(q) ||
        (r.grnumber ?? "").toLowerCase().includes(q) ||
        String(r.jerseyNumber ?? "").includes(q) ||
        (r.outdoorSports ?? "").toLowerCase().includes(q) ||
        (r.indoorSports ?? "").toLowerCase().includes(q)
      );
    });
  }, [rows, search, branchFilter, genderFilter, roleFilter, sportFilter]);

  const filteredSummary = React.useMemo(
    () => ({
      total: filteredRows.length,
      sports: filteredRows.filter((r) => r.role === "sports").length,
      cultural: filteredRows.filter((r) => r.role === "cultural").length,
    }),
    [filteredRows]
  );

  const { overLimitSports, overLimitKeySet } = React.useMemo(() => {
    const counts = new Map<
      string,
      { branch: string; gender: string; sport: string; count: number; max: number }
    >();
    for (const r of rows) {
      if (r.registrationStatus !== "completed" || r.role !== "sports") continue;
      const branch = (r.branch || "Unknown").trim();
      const gender = (r.gender || "").trim().toUpperCase();
      if (isQuotaExemptBranch(branch, gender)) continue;
      const list = [...parseSportsList(r.outdoorSports), ...parseSportsList(r.indoorSports)];
      for (const spLower of list) {
        const sport = spLower.toUpperCase();
        const max = getSportMaxPlayers(gender, sport);
        if (max === null) continue;
        const key = `${branch.toLowerCase()}|${gender}|${sport}`;
        const cur = counts.get(key);
        if (cur) cur.count += 1;
        else counts.set(key, { branch, gender, sport, count: 1, max });
      }
    }
    const over: Array<{ branch: string; gender: string; sport: string; count: number; max: number }> = [];
    const keySet = new Set<string>();
    for (const [k, v] of counts.entries()) {
      if (v.count > v.max) {
        over.push(v);
        keySet.add(k);
      }
    }
    over.sort((a, b) => b.count - b.max - (a.count - a.max));
    const filteredOver = over.filter((item) => {
      if (roleFilter === "cultural") return false;
      if (branchFilter !== "all" && item.branch !== branchFilter) return false;
      if (genderFilter !== "all" && item.gender !== genderFilter.toUpperCase()) return false;
      if (sportFilter !== "all" && item.sport.toLowerCase() !== sportFilter) return false;
      return true;
    });
    return { overLimitSports: filteredOver, overLimitKeySet: keySet };
  }, [rows, branchFilter, genderFilter, sportFilter, roleFilter]);

  if (!authReady) {
    return (
      <div className="flex min-h-[100dvh] w-full items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-fest-orange border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-[100dvh] w-full items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-3xl border border-white/80 bg-white/75 p-6 shadow-xl backdrop-blur-2xl md:p-8">
          <div className="mb-5 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-fest-orange/15 text-fest-orange">
              <ShieldCheck className="h-6 w-6" />
            </span>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-fest-orange">
                READ-ONLY SYNC VIEWER
              </p>
              <h1 className="font-display text-2xl uppercase tracking-wide text-fest-deep">
                GS SYNC DASHBOARD
              </h1>
            </div>
          </div>

          <p className="mb-5 text-xs leading-relaxed text-fest-label">
            Sign in with an authorized Firebase account (`role: authenticated` or Committee Admin) to view synced registrations.
          </p>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setAuthBusy(true);
              setAuthErr("");
              try {
                const res = await loginWithEmailPassword(email, password);
                if (!res.ok) setAuthErr(res.error ?? "Sign-in failed.");
              } finally {
                setAuthBusy(false);
              }
            }}
            className="space-y-3"
          >
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Authorized email"
              className="h-11 w-full rounded-xl border border-white/80 bg-white/80 px-4 text-sm text-fest-deep outline-none focus:border-fest-orange"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="h-11 w-full rounded-xl border border-white/80 bg-white/80 px-4 text-sm text-fest-deep outline-none focus:border-fest-orange"
            />
            {authErr && <p className="text-xs font-medium text-red-600">{authErr}</p>}
            <button
              type="submit"
              disabled={authBusy}
              className="h-11 w-full rounded-xl bg-gradient-to-r from-fest-yellow to-fest-orange font-display text-sm uppercase tracking-wider text-fest-ink shadow-md transition hover:brightness-110 disabled:opacity-50"
            >
              {authBusy ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <button
            type="button"
            disabled={authBusy}
            onClick={async () => {
              setAuthBusy(true);
              setAuthErr("");
              try {
                const res = await signInWithGoogle();
                if (!res.ok) setAuthErr(res.error ?? "Google sign-in failed.");
              } finally {
                setAuthBusy(false);
              }
            }}
            className="mt-3 h-11 w-full rounded-xl border border-white/80 bg-white/70 font-display text-xs uppercase tracking-wider text-fest-deep shadow-xs transition hover:bg-white disabled:opacity-50"
          >
            Sign In with Google
          </button>
        </div>
      </div>
    );
  }

  const workerStatus = (syncStatus?.status || "unknown").toLowerCase();

  const hasRegistrationPass = s._hasHydrated && s.completed && !!s.firstName;
  const profilePhoto = hasRegistrationPass ? s.photo : user?.photoURL ?? null;
  const profileName = hasRegistrationPass
    ? [s.firstName, s.surname].filter(Boolean).join(" ")
    : user?.displayName || user?.email?.split("@")[0] || "Account";
  const profileInitials = hasRegistrationPass
    ? `${s.firstName?.charAt(0) || ""}${s.surname?.charAt(0) || ""}`.toUpperCase() || "U"
    : (user?.displayName || user?.email || "U")
        .split(/[\s@._-]+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? "")
        .join("") || "U";

  const handleProfileClick = () => {
    if (hasRegistrationPass) {
      setIdPassOpen(true);
    } else {
      toast({
        title: "NO ID PASS FOUND",
        description: "This account does not have a student or Daimond registration pass.",
      });
    }
  };

  const handleSignOut = async () => {
    await logoutFirebase();
    s.logout();
    setUnlockToken(null);
    setIdPassOpen(false);
  };

  if (gateChecking && !unlockToken) {
    return (
      <div className="flex min-h-[100dvh] w-full items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-fest-orange border-t-transparent" />
      </div>
    );
  }

  if (gateDenied) {
    return (
      <div className="flex min-h-[100dvh] w-full items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-3xl border border-white/80 bg-white/80 p-6 text-center shadow-xl backdrop-blur-2xl md:p-8">
          <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/15 text-red-600">
            <Lock className="h-6 w-6" />
          </span>
          <h1 className="font-display text-2xl uppercase tracking-wide text-fest-deep">
            ACCESS DENIED
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-fest-label">{gateDenied}</p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Link
              href="/"
              className="rounded-xl border border-white/80 bg-white/80 px-4 py-2.5 font-mono text-xs font-bold uppercase text-fest-deep shadow-xs hover:bg-white"
            >
              Back to Home
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="rounded-xl bg-red-600 px-4 py-2.5 font-mono text-xs font-bold uppercase text-white shadow-xs hover:bg-red-700"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!unlockToken) {
    return (
      <div className="flex min-h-[100dvh] w-full items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-3xl border border-white/80 bg-white/80 p-6 shadow-xl backdrop-blur-2xl md:p-8">
          <div className="mb-5 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-fest-orange/15 text-fest-orange">
              {needsReauth ? <ShieldCheck className="h-6 w-6" /> : <KeyRound className="h-6 w-6" />}
            </span>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-fest-orange">
                HOSTEL DATABASE SECURITY GATE
              </p>
              <h1 className="font-display text-2xl uppercase tracking-wide text-fest-deep">
                VERIFY WITH GOOGLE &amp; PIN
              </h1>
            </div>
          </div>

          <div className="space-y-5">
            {/* Step 1: Verify with Google */}
            <div className="rounded-2xl border border-white/80 bg-white/60 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-fest-label">
                    1. GOOGLE VERIFICATION
                  </p>
                  <p className="text-xs font-semibold text-fest-deep">{user.email}</p>
                </div>
                {!needsReauth && (
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                    ✓ VERIFIED
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={gateBusy}
                onClick={async () => {
                  setGateBusy(true);
                  setGateError("");
                  try {
                    await reauthenticateWithPopup(user, new GoogleAuthProvider());
                    await checkGate(user);
                  } catch {
                    setGateError("Google verification was cancelled or failed.");
                  } finally {
                    setGateBusy(false);
                  }
                }}
                className={cn(
                  "h-10 w-full rounded-xl font-display text-xs uppercase tracking-wider transition disabled:opacity-50",
                  needsReauth
                    ? "bg-gradient-to-r from-fest-yellow to-fest-orange text-fest-ink shadow-md hover:brightness-110"
                    : "border border-white/80 bg-white/80 text-fest-deep shadow-xs hover:bg-white"
                )}
              >
                {gateBusy
                  ? "Verifying..."
                  : needsReauth
                    ? "Verify with Google →"
                    : "Re-Verify with Google"}
              </button>

              {needsReauth && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!user.email) return;
                    setGateBusy(true);
                    setGateError("");
                    try {
                      const cred = EmailAuthProvider.credential(user.email, reauthPassword);
                      await reauthenticateWithCredential(user, cred);
                      setReauthPassword("");
                      await checkGate(user);
                    } catch {
                      setGateError("Incorrect password. Please use Verify with Google above.");
                    } finally {
                      setGateBusy(false);
                    }
                  }}
                  className="flex gap-2 pt-1"
                >
                  <input
                    type="password"
                    required
                    value={reauthPassword}
                    onChange={(e) => setReauthPassword(e.target.value)}
                    placeholder="Or enter account password"
                    className="h-9 flex-1 rounded-xl border border-white/80 bg-white/85 px-3 text-xs text-fest-deep outline-none focus:border-fest-orange"
                  />
                  <button
                    type="submit"
                    disabled={gateBusy}
                    className="h-9 rounded-xl border border-white/80 bg-white/80 px-3 font-mono text-[10px] font-bold uppercase text-fest-deep hover:bg-white disabled:opacity-50"
                  >
                    Verify
                  </button>
                </form>
              )}
            </div>

            {/* Step 2: 6-Digit PIN + Confidentiality */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (needsReauth) {
                  setGateError("Please click 'Verify with Google' above first.");
                  return;
                }
                setGateBusy(true);
                setGateError("");
                try {
                  const token = await user.getIdToken(true);
                  const res = await fetch("/api/gs-dashboard/gate", {
                    method: "POST",
                    headers: {
                      Authorization: `Bearer ${token}`,
                      "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                      action: pinConfigured ? "verify-pin" : "setup-pin",
                      pin: pinInput,
                      confirmPin: confirmPinInput,
                      acceptedConfidentiality,
                    }),
                  });
                  const data = await res.json().catch(() => ({}));
                  if (!res.ok) {
                    if (data.code === "REAUTH_REQUIRED") {
                      setNeedsReauth(true);
                    }
                    throw new Error(data.error || "Verification failed.");
                  }
                  setPinInput("");
                  setConfirmPinInput("");
                  setUnlockToken(data.unlockToken);
                } catch (err) {
                  setGateError(err instanceof Error ? err.message : "Verification failed.");
                } finally {
                  setGateBusy(false);
                }
              }}
              className="space-y-3 rounded-2xl border border-white/80 bg-white/60 p-4"
            >
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-fest-label">
                {pinConfigured ? "2. ENTER 6-DIGIT PIN" : "2. CREATE 6-DIGIT PIN (FIRST TIME)"}
              </p>

              <div className="space-y-2.5">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="Enter 6-digit PIN"
                  className="h-11 w-full rounded-xl border border-white/80 bg-white/85 px-4 text-center font-mono text-base tracking-[0.4em] text-fest-deep outline-none focus:border-fest-orange"
                />
                {!pinConfigured && (
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={confirmPinInput}
                    onChange={(e) =>
                      setConfirmPinInput(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    placeholder="Confirm 6-digit PIN"
                    className="h-11 w-full rounded-xl border border-white/80 bg-white/85 px-4 text-center font-mono text-base tracking-[0.4em] text-fest-deep outline-none focus:border-fest-orange"
                  />
                )}
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-fest-orange/25 bg-white/70 p-3 text-xs leading-relaxed text-fest-deep">
                <input
                  type="checkbox"
                  checked={acceptedConfidentiality}
                  onChange={(e) => setAcceptedConfidentiality(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-fest-orange"
                />
                <span>
                  I confirm that participant data is confidential for SMJV Youth Festival 2026 organizing purposes only and will not be shared externally.
                </span>
              </label>

              {gateError && <p className="text-xs font-medium text-red-600">{gateError}</p>}

              <button
                type="submit"
                disabled={gateBusy || needsReauth}
                className="h-11 w-full rounded-xl bg-gradient-to-r from-fest-yellow to-fest-orange font-display text-sm uppercase tracking-wider text-fest-ink shadow-md hover:brightness-110 disabled:opacity-50"
              >
                {gateBusy
                  ? "Verifying..."
                  : pinConfigured
                    ? "Unlock Hostel Database →"
                    : "Save PIN & Unlock Database →"}
              </button>
            </form>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-fest-border/40 pt-3 text-xs">
            <Link href="/" className="font-mono text-fest-label hover:text-fest-deep">
              ← Home
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="font-mono font-bold text-red-600 hover:underline"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] w-full flex-col">
      <header className="sticky top-0 z-40 border-b border-white/75 bg-white/65 shadow-xs backdrop-blur-2xl">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:grid md:grid-cols-[1fr_auto_1fr] md:items-center md:px-6">
          <div className="justify-self-start">
            <h1 className="font-display text-lg uppercase tracking-wide text-fest-deep md:text-xl">
              HOSTEL <span className="fest-gradient-text">DATABASE</span>
            </h1>
          </div>

          <Link
            href="/"
            className="flex min-w-0 items-center justify-self-center gap-1.5 font-display text-xs uppercase tracking-wide text-fest-deep transition hover:opacity-90 active:scale-95 sm:gap-2.5 sm:text-base md:text-xl"
            title="SMJV Youth Festival 2026 - Go to Home"
          >
            <img
              src="/logo.jpg"
              alt="SMJV Youth Festival 2026 Logo"
              className="h-7 w-7 shrink-0 rounded-full border border-fest-orange/30 object-cover shadow-sm sm:h-8 sm:w-8 md:h-9 md:w-9"
            />
            <span className="truncate whitespace-nowrap">
              SMJV YOUTH FESTIVAL <span className="fest-gradient-text">2026</span>
            </span>
          </Link>

          <div className="flex flex-wrap items-center justify-self-end gap-2">
            {/* Profile button matching normal view */}
            <button
              type="button"
              onClick={handleProfileClick}
              className="group flex items-center gap-1.5 sm:gap-2.5 rounded-full border border-white/90 bg-white/75 py-0.5 sm:py-1 pl-0.5 sm:pl-1 pr-2.5 sm:pr-3.5 shadow-[0_4px_16px_rgba(28,36,56,0.08),inset_0_1px_1px_rgba(255,255,255,0.9)] backdrop-blur-xl transition hover:border-fest-orange/60 hover:bg-white active:scale-95"
              title={hasRegistrationPass ? "Click to view Official ID Pass" : (user.email ?? undefined)}
            >
              <div className="relative h-7 w-7 sm:h-8 sm:w-8 shrink-0 overflow-hidden rounded-full border-2 border-fest-orange bg-white shadow-sm md:h-9 md:w-9">
                {profilePhoto ? (
                  <img
                    src={profilePhoto}
                    alt={profileName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-fest-yellow to-fest-orange font-display text-[10px] sm:text-xs font-bold text-fest-ink">
                    {profileInitials}
                  </div>
                )}
              </div>
              <span className="max-w-[110px] sm:max-w-[160px] md:max-w-[200px] truncate font-display text-xs uppercase tracking-wide text-fest-deep group-hover:text-fest-orange md:text-sm">
                {profileName}
              </span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => fetchDashboard(user)}
              className="rounded-full border border-white/80 bg-white/80 p-1.5 sm:p-2 text-fest-deep shadow-xs transition hover:bg-white active:scale-95 disabled:opacity-50"
              title="Refresh"
              aria-label="Refresh"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="rounded-full border border-red-200 bg-red-50/80 p-1.5 sm:p-2 text-red-600 shadow-xs transition hover:bg-red-100 active:scale-95"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-4 py-6 md:px-6">
        {error && (
          <div className="rounded-2xl border border-red-300 bg-red-50/90 p-4 text-sm font-medium text-red-700">
            {error}
          </div>
        )}

        {/* Sync Worker Health Banner */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/80 bg-white/65 p-4 shadow-sm backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-fest-orange/15 text-fest-orange">
              <Activity className="h-5 w-5" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-fest-deep">
                  SYNC WORKER STATUS
                </span>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase",
                    workerStatus === "online" || workerStatus === "healthy"
                      ? "bg-emerald-500/15 text-emerald-700"
                      : workerStatus === "syncing"
                        ? "bg-amber-500/15 text-amber-700"
                        : "bg-slate-500/15 text-slate-700"
                  )}
                >
                  {syncStatus?.status || "Not Started"}
                </span>
              </div>
              <p className="mt-0.5 font-mono text-[11px] text-fest-label">
                Last Sync: {formatDateTime(syncStatus?.last_successful_sync)} · Last Heartbeat:{" "}
                {formatDateTime(syncStatus?.last_heartbeat_at)} · Last Event:{" "}
                {formatDateTime(syncStatus?.last_event_at)}
              </p>
            </div>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Total", val: filteredSummary.total },
            { label: "Sports", val: filteredSummary.sports },
            { label: "Cultural", val: filteredSummary.cultural },
          ].map((card) => (
            <div
              key={card.label}
              className="rounded-2xl border border-white/80 bg-white/65 p-4 shadow-xs backdrop-blur-xl"
            >
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-fest-label">
                {card.label}
              </p>
              <p className="mt-1 font-display text-2xl text-fest-deep">{card.val}</p>
            </div>
          ))}
        </div>

        {/* Over-Limit Sports Warning (Highlighted in Red) */}
        {overLimitSports.length > 0 && (
          <div className="rounded-2xl border-2 border-rose-500 bg-rose-50/95 p-4 shadow-sm">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="font-display text-sm uppercase tracking-wide text-rose-800">
                ⚠ Sports Over Allowed Registration Limit ({overLimitSports.length})
              </p>
              <span className="rounded-full bg-rose-600 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-white">
                New Registrations Blocked Until Below Limit
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {overLimitSports.map((item) => (
                <span
                  key={`${item.branch}-${item.gender}-${item.sport}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400 bg-rose-100 px-3 py-1.5 font-mono text-xs font-bold text-rose-900"
                >
                  <span>{item.branch}</span>
                  <span className="opacity-60">·</span>
                  <span>{item.gender === "FEMALE" ? "Girls" : "Boys"}</span>
                  <span className="opacity-60">·</span>
                  <span className="text-rose-700 underline">{item.sport}</span>
                  <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] text-white">
                    {item.count}/{item.max} (+{item.count - item.max} OVER)
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="grid gap-3 rounded-2xl border border-white/80 bg-white/65 p-4 shadow-xs backdrop-blur-xl md:grid-cols-5">
          <div className="relative md:col-span-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fest-label" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, GR, sport..."
              className="h-10 w-full rounded-xl border border-white/80 bg-white/80 pl-9 pr-3 text-xs text-fest-deep outline-none focus:border-fest-orange"
            />
          </div>

          <select
            value={sportFilter}
            onChange={(e) => setSportFilter(e.target.value)}
            className="h-10 rounded-xl border border-white/80 bg-white/80 px-3 text-xs text-fest-deep outline-none focus:border-fest-orange"
          >
            <option value="all">All Sports</option>
            {sportOptions.map((sp) => (
              <option key={sp} value={sp}>
                {sp}
              </option>
            ))}
          </select>

          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="h-10 rounded-xl border border-white/80 bg-white/80 px-3 text-xs text-fest-deep outline-none focus:border-fest-orange"
          >
            <option value="all">All Branches</option>
            {branchOptions.map((b) => (
              <option key={b} value={b}>
                {b.toUpperCase()}
              </option>
            ))}
          </select>

          <select
            value={genderFilter}
            onChange={(e) => setGenderFilter(e.target.value)}
            className="h-10 rounded-xl border border-white/80 bg-white/80 px-3 text-xs text-fest-deep outline-none focus:border-fest-orange"
          >
            <option value="all">All Genders</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
          </select>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="h-10 rounded-xl border border-white/80 bg-white/80 px-3 text-xs text-fest-deep outline-none focus:border-fest-orange"
          >
            <option value="all">All Roles</option>
            <option value="sports">Sports</option>
            <option value="cultural">Cultural</option>
          </select>
        </div>

        {/* Data Table */}
        <div className="overflow-hidden rounded-2xl border border-white/80 bg-white/75 shadow-sm backdrop-blur-xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-xs">
              <thead className="border-b border-fest-border/60 bg-white/70 font-mono text-[10px] uppercase tracking-wider text-fest-label">
                <tr>
                  <th className="px-3 py-3">#</th>
                  <th className="px-3 py-3">GR No</th>
                  <th className="px-3 py-3">Student Name</th>
                  <th className="px-3 py-3">Branch</th>
                  <th className="px-3 py-3">Gender</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Role</th>
                  <th className="px-3 py-3">Outdoor Sports</th>
                  <th className="px-3 py-3">Indoor Sports</th>
                  <th className="px-3 py-3">Jersey #</th>
                  <th className="px-3 py-3">Kit</th>
                  <th className="px-3 py-3">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-fest-border/40 text-fest-deep">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="px-4 py-10 text-center font-mono text-xs text-fest-label">
                      {loading ? "Loading synced registrations..." : "No matching records found."}
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((r, idx) => {
                    const name = [r.firstName, r.middleName, r.surname].filter(Boolean).join(" ") || "—";
                    return (
                      <tr key={r.mongo_id} className="hover:bg-white/80">
                        <td className="px-3 py-2.5 font-mono text-fest-label">{idx + 1}</td>
                        <td className="px-3 py-2.5 font-mono font-bold">{r.grnumber || "—"}</td>
                        <td className="px-3 py-2.5 font-semibold">{name}</td>
                        <td className="px-3 py-2.5 uppercase">
                          {r.branch || "—"} {r.branch_id ? `(${r.branch_id})` : ""}
                        </td>
                        <td className="px-3 py-2.5 uppercase">{r.gender || "—"}</td>
                        <td className="px-3 py-2.5">
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase",
                              r.registrationStatus === "completed"
                                ? "bg-emerald-500/15 text-emerald-700"
                                : "bg-amber-500/15 text-amber-700"
                            )}
                          >
                            {r.registrationStatus || "—"}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 uppercase font-mono">
                          {r.role || "—"}
                          {r.alsoParticipatesInCultural === "true" && (
                            <span className="ml-1 rounded bg-purple-500/15 px-1.5 py-0.5 text-[9px] font-bold text-purple-700">
                              +CULTURAL
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          {parseSportsList(r.outdoorSports).length === 0 ? (
                            "None"
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {parseSportsList(r.outdoorSports).map((spLower) => {
                                const sport = spLower.toUpperCase();
                                const key = `${(r.branch || "Unknown").trim().toLowerCase()}|${(r.gender || "").trim().toUpperCase()}|${sport}`;
                                const isOver = overLimitKeySet.has(key);
                                return (
                                  <span
                                    key={sport}
                                    className={cn(
                                      "rounded px-1.5 py-0.5 text-[11px] font-semibold",
                                      isOver
                                        ? "border border-rose-400 bg-rose-100 font-bold text-rose-800"
                                        : "bg-slate-100 text-fest-deep"
                                    )}
                                  >
                                    {sport}
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          {parseSportsList(r.indoorSports).length === 0 ? (
                            "None"
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {parseSportsList(r.indoorSports).map((spLower) => {
                                const sport = spLower.toUpperCase();
                                const key = `${(r.branch || "Unknown").trim().toLowerCase()}|${(r.gender || "").trim().toUpperCase()}|${sport}`;
                                const isOver = overLimitKeySet.has(key);
                                return (
                                  <span
                                    key={sport}
                                    className={cn(
                                      "rounded px-1.5 py-0.5 text-[11px] font-semibold",
                                      isOver
                                        ? "border border-rose-400 bg-rose-100 font-bold text-rose-800"
                                        : "bg-slate-100 text-fest-deep"
                                    )}
                                  >
                                    {sport}
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 font-mono">{r.jerseyNumber ?? "—"}</td>
                        <td className="px-3 py-2.5 font-mono">
                          {r.tshirt || "—"} / {r.waist || "—"}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] text-fest-label">
                          {formatDateTime(r.source_updated_at)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      <IdPass
        open={idPassOpen}
        onOpenChange={setIdPassOpen}
        qr={qr}
        onLogout={handleSignOut}
      />
    </div>
  );
}
