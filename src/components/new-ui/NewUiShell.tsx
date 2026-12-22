"use client";

import * as React from "react";
import Link from "next/link";
import "@/styles/new-ui.css";
import { AppProvider, useAppState } from "@/components/new-ui/useAppState";
import { DesktopLeftRail, Footer, Header, MobileTabbar, MoreSheet } from "@/components/new-ui/Shell";
import { StudentAuthModal } from "@/components/navigation/StudentAuthModal";
import { IdPass, useFestQr } from "@/components/register/IdPass";
import { QrScannerModal } from "@/components/scanner/QrScannerModal";
import { SPORTS_BY_ID } from "@/data/new-ui/sports";
import { getNewUiMatchHref } from "@/utils/new-ui/matchLink";
import { formatAmPm } from "@/utils/new-ui/time";
import { useRegister } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";

import type { Category } from "@/data/new-ui/schedule";

function ReminderAlertBanner() {
  const {
    player,
    autoReminderIds,
    notificationPermission,
    requestNotificationPermission,
    liveAlertBanner,
    dismissLiveAlertBanner,
  } = useAppState();
  const [promptDismissed, setPromptDismissed] = React.useState(false);

  if (liveAlertBanner) {
    const { match, reason } = liveAlertBanner;
    const sportName = SPORTS_BY_ID[match.sport]?.name ?? match.sport;
    return (
      <div
        role="status"
        style={{
          background: "var(--maroon)",
          color: "var(--on-maroon)",
          padding: "10px 16px",
          fontSize: "0.875rem",
          borderBottom: "1px solid rgba(255,255,255,0.16)",
        }}
      >
        <div
          className="container-page"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "10px",
          }}
        >
          <div>
            <strong>{reason === "live" ? "LIVE NOW:" : "STARTING SOON:"}</strong>{" "}
            {match.a} v {match.b} ({sportName}) · {match.venue} · {formatAmPm(match.time)}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <Link
              href={getNewUiMatchHref(match)}
              onClick={dismissLiveAlertBanner}
              style={{ color: "var(--gold-soft)", fontWeight: 700, textDecoration: "underline" }}
            >
              Open match →
            </Link>
            <button
              type="button"
              onClick={dismissLiveAlertBanner}
              style={{
                background: "transparent",
                border: "1px solid rgba(255,255,255,0.35)",
                color: "var(--on-maroon)",
                borderRadius: "999px",
                padding: "3px 10px",
                cursor: "pointer",
                fontSize: "0.75rem",
              }}
            >
              Dismiss
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (
    !promptDismissed &&
    player &&
    autoReminderIds.size > 0 &&
    notificationPermission === "default"
  ) {
    return (
      <div
        style={{
          background: "var(--surface-2, var(--cream-2))",
          color: "var(--ink)",
          padding: "8px 16px",
          fontSize: "0.8125rem",
          borderBottom: "1px solid var(--border)",
        }}
      >
        <div
          className="container-page"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "8px",
          }}
        >
          <span>
            Auto-reminders active for your registered sports ({autoReminderIds.size}{" "}
            {autoReminderIds.size === 1 ? "match" : "matches"}).
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <button
              type="button"
              onClick={() => void requestNotificationPermission()}
              style={{
                background: "var(--maroon)",
                color: "var(--on-maroon)",
                border: "none",
                borderRadius: "999px",
                padding: "4px 12px",
                cursor: "pointer",
                fontWeight: 700,
                fontSize: "0.75rem",
              }}
            >
              Enable push alerts
            </button>
            <button
              type="button"
              onClick={() => setPromptDismissed(true)}
              style={{
                background: "transparent",
                border: "none",
                color: "var(--ink-2)",
                cursor: "pointer",
                fontSize: "0.75rem",
              }}
            >
              Later
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}

export function NewUiShell({
  children,
  initialCategory,
  hideFooter = false,
}: {
  children: React.ReactNode;
  initialCategory?: Category;
  hideFooter?: boolean;
}) {
  const [moreOpen, setMoreOpen] = React.useState(false);
  const [authOpen, setAuthOpen] = React.useState(false);
  const [passOpen, setPassOpen] = React.useState(false);
  const [scannerOpen, setScannerOpen] = React.useState(false);
  const qr = useFestQr();
  const s = useRegister();
  const { toast } = useToast();

  const handleLogout = React.useCallback(() => {
    s.logout();
    setPassOpen(false);
    toast({
      title: "LOGGED OUT",
      description: "You have been logged out. Click Log in to switch accounts.",
    });
  }, [s, toast]);

  return (
    <div className="smjv-new-ui smjv-new-ui-body min-h-screen flex flex-col">
      <AppProvider
        initialCategory={initialCategory}
        onOpenLogin={() => setAuthOpen(true)}
        onOpenIdPass={() => setPassOpen(true)}
      >
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        <Header onOpenMore={() => setMoreOpen(true)} />
        <ReminderAlertBanner />
        <main id="main-content" className="app-main flex-1" tabIndex={-1}>
          {children}
        </main>
        {!hideFooter && <Footer />}
        <DesktopLeftRail />
        <MobileTabbar />
        <MoreSheet open={moreOpen} onClose={() => setMoreOpen(false)} />
        <StudentAuthModal open={authOpen} onOpenChange={setAuthOpen} />
        <IdPass
          open={passOpen}
          onOpenChange={setPassOpen}
          qr={qr}
          onLogout={handleLogout}
          onOpenScanner={() => setScannerOpen(true)}
        />
        <QrScannerModal
          open={scannerOpen}
          onOpenChange={setScannerOpen}
          onOpenAuth={() => setAuthOpen(true)}
        />
      </AppProvider>
    </div>
  );
}
