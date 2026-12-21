import { NewUiShell } from "@/components/new-ui/NewUiShell";
import { FixturesView } from "@/components/new-ui/pages/FixturesView";

export default function GirlsSchedulePage() {
  return (
    <NewUiShell initialCategory="girls">
      <FixturesView />
    </NewUiShell>
  );
}
