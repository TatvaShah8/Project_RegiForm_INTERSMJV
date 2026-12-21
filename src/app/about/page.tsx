import type { Metadata } from "next";
import { NewUiShell } from "@/components/new-ui/NewUiShell";
import { AboutView } from "@/components/new-ui/pages/AboutView";

export const metadata: Metadata = {
  title: "About · SMJV Youth Festival 2026",
};

export default function AboutPage() {
  return (
    <NewUiShell>
      <AboutView />
    </NewUiShell>
  );
}
