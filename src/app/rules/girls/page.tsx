import { NewUiShell } from "@/components/new-ui/NewUiShell";
import { RulesView } from "@/components/new-ui/pages/RulesView";

export default function GirlsRulesPage() {
  return (
    <NewUiShell initialCategory="girls">
      <RulesView />
    </NewUiShell>
  );
}
