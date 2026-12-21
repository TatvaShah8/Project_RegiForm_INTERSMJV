"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Lock, LogIn } from "lucide-react";
import { NewUiShell } from "@/components/new-ui/NewUiShell";
import { RegistrationFlow } from "@/components/register/RegistrationFlow";
import { StudentAuthModal } from "@/components/navigation/StudentAuthModal";
import { SectionErrorBoundary } from "@/components/common/ErrorBoundary";
import { isRegistrationOpen } from "@/lib/fest";
import { useRegister } from "@/lib/store";

export default function RegisterPage() {
  const router = useRouter();
  const s = useRegister();
  const isHydrated = s._hasHydrated;
  const isLoggedIn = isHydrated && s.completed && !!s.firstName;
  const [authOpen, setAuthOpen] = React.useState(false);

  React.useEffect(() => {
    if (isLoggedIn) {
      router.replace("/schedule/boys");
    }
  }, [isLoggedIn, router]);

  if (isLoggedIn) {
    return null;
  }

  const [regOpen, setRegOpen] = React.useState(() => isRegistrationOpen());

  React.useEffect(() => {
    setRegOpen(isRegistrationOpen());
    const t = setInterval(() => setRegOpen(isRegistrationOpen()), 10_000);
    return () => clearInterval(t);
  }, []);

  if (!regOpen) {
    return (
      <NewUiShell>
        <div className="mx-auto flex w-full max-w-xl flex-col items-center justify-center px-4 py-16">
          <div
            className="w-full rounded-[18px] border p-8 text-center shadow-[0_14px_34px_rgba(27,15,17,0.09)]"
            style={{
              background: "var(--card)",
              borderColor: "var(--line)",
              color: "var(--ink)",
            }}
          >
            <div
              className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border"
              style={{
                borderColor: "var(--line)",
                background: "var(--surface-warm)",
                color: "var(--maroon)",
              }}
            >
              <Lock className="h-7 w-7" />
            </div>
            <span
              className="mt-4 inline-block rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-widest"
              style={{
                borderColor: "var(--line)",
                background: "var(--surface-warm)",
                color: "var(--maroon)",
              }}
            >
              Registrations Paused
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl" style={{ color: "var(--ink)" }}>
              Registration is currently closed
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
              New registrations are closed for now. Already registered? Log in below to view or print your official tournament ID pass.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-sm transition hover:opacity-90 active:scale-[0.98]"
                style={{ background: "var(--maroon)" }}
              >
                <LogIn className="h-4 w-4" />
                <span>Log in to view my pass</span>
              </button>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-bold uppercase tracking-wider transition hover:opacity-80"
                style={{
                  borderColor: "var(--line)",
                  background: "var(--surface-warm)",
                  color: "var(--ink)",
                }}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Home</span>
              </Link>
            </div>
          </div>
        </div>
        <StudentAuthModal open={authOpen} onOpenChange={setAuthOpen} />
      </NewUiShell>
    );
  }

  return (
    <NewUiShell>
      <div className="fest-scroll mx-auto w-full max-w-5xl px-3 py-6 pb-12 md:px-6">
        <SectionErrorBoundary name="Registration Portal">
          <RegistrationFlow showHeader={false} />
        </SectionErrorBoundary>
      </div>
    </NewUiShell>
  );
}
