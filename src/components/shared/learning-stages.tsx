import { LEARNING_THEME_IDS } from "@/types";
import { LEARNING_THEMES } from "@/themes";

export function LearningStages() {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {LEARNING_THEME_IDS.map((themeId) => {
        const theme = LEARNING_THEMES[themeId];
        const [minGrade, maxGrade] = theme.gradeRange;

        return (
          <li
            key={themeId}
            className="flex flex-col rounded-2xl border border-border bg-surface p-5 shadow-sm"
          >
            <span className="text-xs font-semibold uppercase tracking-widest text-brand">
              Class {minGrade}–{maxGrade}
            </span>
            <h3 className="mt-2 text-lg font-bold text-ink">{theme.name}</h3>
            <p className="mt-2 text-sm leading-6 text-muted">{theme.summary}</p>
          </li>
        );
      })}
    </ul>
  );
}
