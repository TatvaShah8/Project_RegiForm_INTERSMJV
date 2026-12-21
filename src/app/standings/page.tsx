import type { Metadata } from "next";
import { NewUiShell } from "@/components/new-ui/NewUiShell";
import { TableView } from "@/components/new-ui/pages/TableView";

export const metadata: Metadata = {
  title: "Points Table & Standings · SMJV Youth Festival 2026",
};

export default function StandingsPage() {
  return (
    <NewUiShell>
      <TableView />
    </NewUiShell>
  );
}
