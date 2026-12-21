"use client";

import * as React from "react";
import "@/styles/new-ui.css";
import { AppProvider } from "@/components/new-ui/useAppState";
import { DesktopLeftRail, Footer, Header, MobileTabbar, MoreSheet } from "@/components/new-ui/Shell";
import { StudentAuthModal } from "@/components/navigation/StudentAuthModal";
import { IdPass, useFestQr } from "@/components/register/IdPass";
import { useRegister } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";

import type { Category } from "@/data/new-ui/schedule";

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
        <main id="main-content" className="app-main flex-1" tabIndex={-1}>
          {children}
        </main>
        {!hideFooter && <Footer />}
        <DesktopLeftRail />
        <MobileTabbar />
        <MoreSheet open={moreOpen} onClose={() => setMoreOpen(false)} />
        <StudentAuthModal open={authOpen} onOpenChange={setAuthOpen} />
        <IdPass open={passOpen} onOpenChange={setPassOpen} qr={qr} onLogout={handleLogout} />
      </AppProvider>
    </div>
  );
}
