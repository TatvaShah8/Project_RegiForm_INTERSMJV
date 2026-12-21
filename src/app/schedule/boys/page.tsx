import { NewUiShell } from "@/components/new-ui/NewUiShell";
import { FixturesView } from "@/components/new-ui/pages/FixturesView";

export default function BoysSchedulePage() {
  return (
    <NewUiShell initialCategory="boys">
      <FixturesView />
    </NewUiShell>
  );
}
