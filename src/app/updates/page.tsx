import type { Metadata } from "next";
import { NewUiShell } from "@/components/new-ui/NewUiShell";
import { UpdatesView } from "@/components/new-ui/pages/MoreViews";

export const metadata: Metadata = {
  title: "Updates · SMJV Youth Festival 2026",
};

export default function UpdatesPage() {
  return (
    <NewUiShell>
      <UpdatesView />
    </NewUiShell>
  );
}
