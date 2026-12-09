import type { Metadata } from "next";
import { FoodPortalClient } from "@/components/food/FoodPortalClient";
import { SectionErrorBoundary } from "@/components/common/ErrorBoundary";

export const metadata: Metadata = {
  title: "Food Coordinator Dashboard · SMJV Youth Festival 2026",
  robots: {
    index: false,
    follow: false,
  },
};

export default function FoodCoordinatorPage() {
  return (
    <SectionErrorBoundary name="Food Coordinator Dashboard">
      <FoodPortalClient />
    </SectionErrorBoundary>
  );
}
