import type { Grade } from "@/types";
import { getThemeIdForGrade, LEARNING_THEMES } from "@/themes";
import { cn } from "@/lib/utils";
import { FutureAchieverDashboard } from "./dashboards/future-achiever-dashboard";
import { KnowledgeChampionDashboard } from "./dashboards/knowledge-champion-dashboard";
import { LittleExplorerDashboard } from "./dashboards/little-explorer-dashboard";
import { YoungExplorerDashboard } from "./dashboards/young-explorer-dashboard";
import { PreviewToolbar } from "./preview-toolbar";

/**
 * Selects the age-adaptive dashboard by grade. The palette class is the only
 * thing the theme engine has to place on the DOM: layout, density and
 * navigation are chosen by the typed theme configuration below.
 */
export function PreviewShell({ grade }: { grade: Grade }) {
  const themeId = getThemeIdForGrade(grade);
  const theme = LEARNING_THEMES[themeId];

  return (
    <div className={cn("min-h-dvh bg-canvas text-ink", theme.presentation.paletteClass)}>
      <PreviewToolbar grade={grade} />
      <main id="main-content">
        {themeId === "little-explorers" ? <LittleExplorerDashboard grade={grade} /> : null}
        {themeId === "young-explorers" ? <YoungExplorerDashboard grade={grade} /> : null}
        {themeId === "knowledge-champions" ? <KnowledgeChampionDashboard grade={grade} /> : null}
        {themeId === "future-achievers" ? <FutureAchieverDashboard grade={grade} /> : null}
      </main>
    </div>
  );
}
