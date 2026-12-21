import type { Metadata } from "next";
import { NewUiShell } from "@/components/new-ui/NewUiShell";
import { ExploreView } from "@/components/new-ui/pages/MoreViews";

export const metadata: Metadata = {
  title: "Explore Vadodara · SMJV Youth Festival 2026",
};

export default function ExplorePage() {
  return (
    <NewUiShell>
      <ExploreView />
    </NewUiShell>
  );
}
