import type { Metadata } from "next";
import { HeliumFormClient } from "@/components/register/HeliumFormClient";

export const metadata: Metadata = {
  title: "Helium | SMJV Youth Festival 2026",
  robots: { index: false, follow: false },
};

export default function HeliumPage() {
  return <HeliumFormClient />;
}
