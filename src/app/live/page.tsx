import type { Metadata } from "next";
import { NewUiShell } from "@/components/new-ui/NewUiShell";
import { LiveView } from "@/components/new-ui/pages/LiveView";

export const metadata: Metadata = {
  title: "Live Scores · SMJV Youth Festival 2026",
};

export default function LivePage() {
  return (
    <NewUiShell>
      <LiveView />
    </NewUiShell>
  );
}
