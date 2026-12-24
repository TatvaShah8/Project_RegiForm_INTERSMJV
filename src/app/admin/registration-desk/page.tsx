import type { Metadata } from "next";
import { RegistrationDeskClient } from "@/components/admin/RegistrationDeskClient";

export const metadata: Metadata = {
  title: "Registration Desk Scanner | SMJV Youth Festival 2026",
  robots: { index: false, follow: false },
};

export default function RegistrationDeskPage() {
  return <RegistrationDeskClient />;
}
