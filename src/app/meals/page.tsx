import type { Metadata } from "next";
import { NewUiShell } from "@/components/new-ui/NewUiShell";
import { MealsView } from "@/components/new-ui/pages/MoreViews";

export const metadata: Metadata = {
  title: "Meals & Dining · SMJV Youth Festival 2026",
};

export default function MealsPage() {
  return (
    <NewUiShell>
      <MealsView />
    </NewUiShell>
  );
}
