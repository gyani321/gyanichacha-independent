# Theme Architecture (Phase 3)

Themes are configuration, not forks: one codebase, one data contract, four presentation systems.

## 1. Source of truth

- `src/types/domain.ts` — `Grade`, `LearningThemeId` unions.
- `src/themes/learning-themes.ts` — `LEARNING_THEMES` with `ThemePresentation` per theme.
- `src/themes/grade-theme.ts` — exhaustive `Record<Grade, LearningThemeId>` mapping plus
  `parseGrade`/`getThemeIdForGrade`/`tryGetThemeIdForGrade` (invalid grades never guess a theme).
- `src/styles/tokens.css` — `.theme-*` classes remapping semantic tokens.

## 2. The four themes

| Theme               | Classes | Palette class               | Navigation        | Density  | Achievement | Focus     | Motion  | Mascot    | Leaderboard                      |
| ------------------- | ------- | --------------------------- | ----------------- | -------- | ----------- | --------- | ------- | --------- | -------------------------------- |
| Little Explorers    | 1–3     | `theme-little-explorers`    | picture-grid      | roomy    | stars       | comfort   | gentle  | prominent | none                             |
| Young Explorers     | 4–6     | `theme-young-explorers`     | mission-map       | balanced | badges      | adventure | playful | friendly  | none                             |
| Knowledge Champions | 7–9     | `theme-knowledge-champions` | sidebar-dashboard | balanced | levels      | mastery   | snappy  | accent    | private (synthetic preview only) |
| Future Achievers    | 10–12   | `theme-future-achievers`    | compact-workspace | dense    | milestones  | exams     | minimal | subtle    | none                             |

## 3. How a preview is rendered

`/preview/class/[grade]` → `parseGrade()` (invalid → localized 404) → `getThemeIdForGrade()` →
`PreviewShell` (`src/components/preview/preview-shell.tsx`) wraps content in the theme palette class,
renders the shared `PreviewToolbar`, and mounts exactly one dashboard:

- `dashboards/little-explorer-dashboard.tsx` — top pill navigation, picture cards, star row, week chart.
- `dashboards/young-explorer-dashboard.tsx` — sidebar + mission hero, subject adventures, learning path.
- `dashboards/knowledge-champion-dashboard.tsx` — sidebar dashboard, mastery bars, XP card, badges,
  weekly challenge, synthetic leaderboard (rank derived by `getChampionLeaderboard()`).
- `dashboards/future-achiever-dashboard.tsx` — compact top nav, stat cards, timetable table, mock
  chart, revision priorities, mistake notebook, career prompts. No invented exam dates.

All four share `PreviewNav` (top/sidebar/compact variants), `PreviewProfile`, `PreviewFooter`, UI
primitives and the synthetic dataset in `src/data/preview/dashboard-data.ts`.

## 4. Rules

- Theme selection must not change authorization, difficulty or reward eligibility (none exist in
  Phase 3, but previews must not imply otherwise).
- Invalid grade ⇒ 404, never a guessed theme. Grades 1–12 are statically generated
  (`generateStaticParams`); `dynamicParams` is not used (incompatible with `cacheComponents`).
- A new theme = new `LearningThemeId`, definition, palette class, grade-range update in
  `grade-theme.ts`, dashboard component, and tests (`tests/themes/presentation.test.ts` enforces
  distinct palette/navigation/focus/achievement/mascot and contiguous, non-overlapping ranges).
- Leaderboard copy may only appear where `presentation.leaderboard` allows it, and always labelled
  synthetic.
- Landing-page theme cards, thumbnails and swatches derive from the same configuration
  (`THEME_ORDER` in `src/config/navigation.ts`) — no duplicated theme lists in components.

## 5. i18n interplay

Theme copy (names, taglines, dashboard strings) lives in `messages/*.json` under `themes` and
`preview.dashboards`. The brand name itself is never translated.
