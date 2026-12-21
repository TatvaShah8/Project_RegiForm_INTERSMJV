import type { Metadata } from "next";
import { NewUiShell } from "@/components/new-ui/NewUiShell";
import { VenuesView } from "@/components/new-ui/pages/MoreViews";

export const metadata: Metadata = {
  title: "Venues · SMJV Youth Festival 2026",
};

export default function VenuesPage() {
  return (
    <NewUiShell>
      <VenuesView />
    </NewUiShell>
  );
}
