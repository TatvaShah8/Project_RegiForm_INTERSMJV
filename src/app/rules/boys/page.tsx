import { NewUiShell } from "@/components/new-ui/NewUiShell";
import { RulesView } from "@/components/new-ui/pages/RulesView";

export default function BoysRulesPage() {
  return (
    <NewUiShell initialCategory="boys">
      <RulesView />
    </NewUiShell>
  );
}
