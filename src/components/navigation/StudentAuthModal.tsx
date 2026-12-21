"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { X, LogIn, UserPlus, Eye, EyeOff } from "lucide-react";
import { useRegister } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { loadRegistration } from "@/lib/registration-api";
import { signInWithGoogle, loginWithEmailPassword, resetAccountPassword, isUserEmailVerified, logoutFirebase } from "@/lib/auth-service";
import { REGISTRATION_OPEN } from "@/lib/fest";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

interface StudentAuthModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultTab?: "login" | "register";
}

export function StudentAuthModal({
  open,
  onOpenChange,
  defaultTab = "login",
}: StudentAuthModalProps) {
  const router = useRouter();
  const s = useRegister();
  const { toast } = useToast();

  const [tab, setTab] = React.useState<"login" | "register">(defaultTab);
  const [identifier, setIdentifier] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [resettingPassword, setResettingPassword] = React.useState(false);
  const [loadingGoogle, setLoadingGoogle] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setTab(defaultTab);
      setError(null);
    }
  }, [open, defaultTab]);

  const handleGoogleAuth = async () => {
    setLoadingGoogle(true);
    setError(null);
    try {
      const res = await signInWithGoogle();
      if (!res.ok || !res.user) {
        if (res.code === "auth/popup-closed-by-user" || res.code === "auth/cancelled-popup-request") {
          setError("Google sign-in window was closed.");
        } else {
          setError(res.error || "Google sign-in was cancelled or could not be completed.");
        }
        return;
      }
      const userEmail = res.user.email;
      if (!userEmail) {
        setError("No email address returned from your Google account.");
        return;
      }

      // 1. Check if user already completed registration
      const account = await loadRegistration();
      if (!account?.completed && !REGISTRATION_OPEN) {
        await logoutFirebase();
        setError("No completed registration found for this account. New registrations are currently closed.");
        return;
      }
      if (account?.completed) {
        s.loginAccount(account);
        toast({
          title: "LOGGED IN WITH GOOGLE ✓",
          description: `Welcome back, ${[account.firstName, account.surname].filter(Boolean).join(" ")}!`,
        });
        onOpenChange(false);
        return;
      }

      if (!REGISTRATION_OPEN) {
        await logoutFirebase();
        setError("No completed registration found for this Google account. New registrations are currently closed.");
        return;
      }

      // 2. New student registration with pre-verified Google email
      s.set("email", userEmail);
      s.set("emailVerified", isUserEmailVerified(res.user));
      toast({
        title: "GOOGLE ACCOUNT AUTHENTICATED ✓",
        description: `Verified ${userEmail}. Please fill your official details manually for certificates.`,
      });
      onOpenChange(false);
      router.push("/register");
    } catch (err: any) {
      setError(err.message || "Failed to sign in with Google.");
    } finally {
      setLoadingGoogle(false);
    }
  };

  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);

    const id = identifier.trim();
    if (!id) {
      setError("Please enter your registered Email ID");
      return;
    }

    if (!id.includes("@") || !password) {
      setError("Enter your Firebase email address and password, or sign in with Google.");
      return;
    }
    try {
      const result = await loginWithEmailPassword(id, password);
      if (!result.ok || !result.user) throw new Error(result.error || "Sign-in failed");
      const account = await loadRegistration();
      if (!account?.completed && !REGISTRATION_OPEN) {
        await logoutFirebase();
        setError("No completed registration found for this account. New registrations are currently closed.");
        return;
      }
      if (account) s.loginAccount(account);
      else {
        s.set("email", result.user.email ?? id);
        s.set("emailVerified", isUserEmailVerified(result.user));
      }
      onOpenChange(false);
      if (!account?.completed) router.push("/register");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not load your registration");
    }
  };

  const handlePasswordReset = async () => {
    if (resettingPassword) return;
    setError(null);
    if (!identifier.trim().includes("@")) {
      setError("Enter your registered email address first.");
      return;
    }
    setResettingPassword(true);
    try {
      const result = await resetAccountPassword(identifier);
      if (!result.ok) {
        setError(result.error || "Could not request password reset");
        return;
      }
      toast({
        title: "PASSWORD RESET REQUESTED",
        description: "If this email has an eligible account, you will receive a password-reset link. Check your inbox and spam folder.",
      });
    } finally {
      setResettingPassword(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="w-[calc(100%-1rem)] max-w-md md:max-w-3xl overflow-hidden rounded-2xl sm:rounded-3xl border border-[#e3d9cb] bg-[#faf4e8] p-0 shadow-[0_24px_64px_rgba(28,21,19,0.28)]"
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Student Portal Login &amp; Registration</DialogTitle>
          <DialogDescription>
            Log in to access your tournament pass or start a new student registration.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col md:flex-row min-h-[480px]">
          {/* Left Editorial Maroon Panel (no cricket photo) */}
          <div className="relative hidden md:flex md:w-[44%] flex-col justify-between overflow-hidden bg-gradient-to-br from-[#6b1419] via-[#8b1e24] to-[#420a0e] p-7 text-white">
            <div
              className="pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full bg-white/10 blur-3xl"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-[#e39b3d]/15 blur-3xl"
              aria-hidden="true"
            />

            <div className="relative flex items-center gap-3">
              <img
                src="/assets/inter-smjv-logo.jpg"
                alt="SMJV Youth Festival 2026 Logo"
                className="h-10 w-10 rounded-xl border border-white/25 object-cover shadow-sm"
              />
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-white">
                  SMJV YOUTH FESTIVAL
                </p>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/75">
                  24–26 Dec 2026 · Vadodara
                </p>
              </div>
            </div>

            <div className="relative space-y-3">
              <p className="text-3xl font-extrabold leading-[1.08] tracking-tight text-white">
                Your match day starts here.
              </p>
              <p className="text-sm leading-relaxed text-white/80">
                Log in to view your official tournament ID pass, follow live scores, and stay connected with your hostel squad.
              </p>
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="relative flex-1 bg-[#faf4e8] px-6 py-6 sm:px-8 sm:py-7">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Close"
              className="absolute right-4 top-4 rounded-full p-1.5 text-[#6f625c] transition hover:bg-[#ede4d4] hover:text-[#1c1513]"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Mobile brand strip */}
            <div className="mb-4 flex items-center gap-2.5 md:hidden">
              <img
                src="/assets/inter-smjv-logo.jpg"
                alt="SMJV Youth Festival 2026 Logo"
                className="h-8 w-8 rounded-lg border border-[#e3d9cb] object-cover"
              />
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wide text-[#1c1513]">
                  SMJV YOUTH FESTIVAL 2026
                </p>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6f625c]">
                  Student Accreditation Portal
                </p>
              </div>
            </div>

            <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#8b1e24]">
              {tab === "login" ? "Welcome back" : "New registration"}
            </p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#8b1e24]">
              {tab === "login" ? "Log in" : "Register"}
            </h2>

            {/* Pill Switcher */}
            <div className="mt-4 inline-flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setTab("login");
                  setError(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                  tab === "login"
                    ? "bg-[#8b1e24] text-white shadow-xs"
                    : "border border-[#e3d9cb] bg-white text-[#1c1513] hover:border-[#8b1e24]/50"
                }`}
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Log in</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setTab("register");
                  setError(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                  tab === "register"
                    ? "bg-[#8b1e24] text-white shadow-xs"
                    : "border border-[#e3d9cb] bg-white text-[#1c1513] hover:border-[#8b1e24]/50"
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Register</span>
              </button>
            </div>

            {/* Tab Content */}
            <div className="fest-scroll mt-5 max-h-[68vh] overflow-y-auto pr-0.5">
              {tab === "login" ? (
                <div className="space-y-4">
                  <p className="text-xs sm:text-sm text-[#6f625c]">
                    Enter your registered Email to view your official tournament ID pass.
                  </p>

                  {error && (
                    <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-700">
                      {error}
                    </div>
                  )}

                  {/* Google 1-Click Sign-in Button */}
                  <button
                    type="button"
                    disabled={loadingGoogle}
                    onClick={handleGoogleAuth}
                    className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-[#e3d9cb] bg-white px-4 text-xs font-bold uppercase tracking-wider text-[#1c1513] shadow-2xs transition hover:border-[#8b1e24] hover:bg-white/90 active:scale-[0.99] disabled:opacity-60"
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                    </svg>
                    <span>{loadingGoogle ? "Connecting with Google…" : "Continue with Google"}</span>
                  </button>

                  <div className="relative my-1 text-center">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-[#e3d9cb]" />
                    </div>
                    <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
                      <span className="bg-[#faf4e8] px-2.5 text-[#6f625c]">
                        Or sign in with email &amp; password
                      </span>
                    </div>
                  </div>

                  <form onSubmit={handleLogin} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-bold text-[#1c1513]">
                        Email ID
                      </label>
                      <input
                        type="text"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="Your registered email address"
                        className="mt-1.5 h-11 w-full rounded-xl border border-[#e3d9cb] bg-white px-3.5 text-sm text-[#1c1513] outline-none transition placeholder:text-[#9c8e86] focus:border-[#8b1e24]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#1c1513]">
                        Password
                      </label>
                      <div className="relative mt-1.5">
                        <input
                          type={showPassword ? "text" : "password"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter your account password"
                          className="h-11 w-full rounded-xl border border-[#e3d9cb] bg-white px-3.5 pr-10 text-sm text-[#1c1513] outline-none transition placeholder:text-[#9c8e86] focus:border-[#8b1e24]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          aria-label={showPassword ? "Hide password" : "Show password"}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6f625c] hover:text-[#1c1513]"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#8b1e24] text-sm font-bold text-white shadow-sm transition hover:bg-[#73181d] active:scale-[0.99]"
                    >
                      <LogIn className="h-4 w-4" />
                      <span>Log in to ID Pass</span>
                    </button>

                    <div className="flex items-center justify-between pt-1 text-xs">
                      <button
                        type="button"
                        disabled={resettingPassword}
                        onClick={handlePasswordReset}
                        className="font-semibold text-[#8b1e24] underline underline-offset-4 hover:opacity-80 disabled:opacity-50"
                      >
                        {resettingPassword ? "Sending reset email…" : "Forgot password?"}
                      </button>

                      <p className="text-[#6f625c]">
                        New student?{" "}
                        <button
                          type="button"
                          onClick={() => setTab("register")}
                          className="font-bold text-[#8b1e24] underline underline-offset-4 hover:opacity-80"
                        >
                          Register here
                        </button>
                      </p>
                    </div>
                  </form>
                </div>
              ) : (
                /* Register tab */
                <div className="space-y-4">
                  <p className="text-xs sm:text-sm text-[#6f625c]">
                    Select whether you want to participate in sports competition or cultural stage performances.
                  </p>

                  <div className="grid gap-3">
                    {/* Box 1: Sports Team */}
                    <button
                      type="button"
                      onClick={() => {
                        s.set("role", "sports");
                        onOpenChange(false);
                        router.push("/register");
                      }}
                      className="group flex w-full flex-col justify-between rounded-2xl border border-[#e3d9cb] bg-white p-4 text-left transition hover:border-[#8b1e24] hover:shadow-sm active:scale-[0.99]"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#8b1e24] text-xl text-white">
                          ⚡
                        </div>
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#8b1e24]">
                            Athletics &amp; Competition
                          </span>
                          <h4 className="text-sm sm:text-base font-extrabold text-[#1c1513]">
                            Register for Sports Team
                          </h4>
                        </div>
                      </div>
                      <p className="mt-2 text-xs text-[#6f625c] leading-relaxed">
                        Compete in 10+ outdoor &amp; indoor sports (Cricket, Football, Volleyball, Pickleball, Table Tennis, Badminton, Chess &amp; more).
                      </p>
                      <div className="mt-3 flex items-center justify-between rounded-xl bg-[#8b1e24] px-3.5 py-2 text-xs font-bold text-white transition group-hover:bg-[#73181d]">
                        <span>Proceed as Sports Player</span>
                        <span>→</span>
                      </div>
                    </button>

                    {/* Box 2: Cultural Team */}
                    <button
                      type="button"
                      onClick={() => {
                        s.set("role", "cultural");
                        onOpenChange(false);
                        router.push("/register");
                      }}
                      className="group flex w-full flex-col justify-between rounded-2xl border border-[#e3d9cb] bg-white p-4 text-left transition hover:border-[#8b1e24] hover:shadow-sm active:scale-[0.99]"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1c1513] text-xl text-white">
                          🎭
                        </div>
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#8b1e24]">
                            Stage Arts &amp; Performances
                          </span>
                          <h4 className="text-sm sm:text-base font-extrabold text-[#1c1513]">
                            Register for Cultural Team
                          </h4>
                        </div>
                      </div>
                      <p className="mt-2 text-xs text-[#6f625c] leading-relaxed">
                        Represent your branch in Garba, Raas, Dance drama, Singing, Instrumental performances &amp; stage showcases.
                      </p>
                      <div className="mt-3 flex items-center justify-between rounded-xl bg-[#1c1513] px-3.5 py-2 text-xs font-bold text-white transition group-hover:bg-[#322723]">
                        <span>Proceed as Cultural Performer</span>
                        <span>→</span>
                      </div>
                    </button>
                  </div>

                  <div className="pt-1 text-center">
                    <p className="text-xs text-[#6f625c]">
                      Already registered?{" "}
                      <button
                        type="button"
                        onClick={() => setTab("login")}
                        className="font-bold text-[#8b1e24] underline underline-offset-4 hover:opacity-80"
                      >
                        Sign in to your ID pass
                      </button>
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
