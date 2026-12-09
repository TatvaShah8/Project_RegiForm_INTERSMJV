import type { Metadata } from "next";
import { FoodCoordinatorDashboard } from "@/components/food/FoodCoordinatorDashboard";
import { SectionErrorBoundary } from "@/components/common/ErrorBoundary";

export const metadata: Metadata = {
  title: "Food Coordinator Portal · SMJV Youth Festival 2026",
  robots: {
    index: false,
    follow: false,
  },
};

export default function FoodCoordinatorPage() {
  return (
    <SectionErrorBoundary name="Food Coordinator Portal">
      <FoodCoordinatorDashboard />
    </SectionErrorBoundary>
  );
}
