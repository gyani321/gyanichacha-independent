# Design System (Phase 3)

The single source of truth for visual values is `src/styles/tokens.css`, consumed by Tailwind CSS 4
as utilities (e.g. `bg-canvas`, `text-ink`, `font-display`, `rounded-card`, `shadow-card`).
Components must use tokens, not raw hex/pixel values.

## 1. Tokens

- **Color:** semantic canvas/surface/ink/muted/border, brand (+strong/soft/on-_), accent
  (+strong/soft/on-_), success/warning/danger (+soft), focus, highlight, and four fixed chart accents.
  Chart color is always paired with text labels or a screen-reader table.
- **Typography:** `--font-sans` (Inter + Noto Sans Devanagari), `--font-display` (Plus Jakarta Sans),
  `--font-mono`.
- **Radius:** xs–xl plus `--radius-card` (themes may remap card radius).
- **Elevation:** `--shadow-card`, `--shadow-raised`, `--shadow-focus`.
- **Motion:** `--ease-out-soft`, `--ease-spring`, duration tokens, and `rise`/`fade-in`/`float`/`pop`
  keyframes. All non-essential motion is disabled under `prefers-reduced-motion` in `globals.css`.
  No Framer Motion in Phase 3.

## 2. Theme overrides

`.theme-little-explorers`, `.theme-young-explorers`, `.theme-knowledge-champions`, and
`.theme-future-achievers` remap only semantic tokens. Palette classes come from
`ThemePresentation.paletteClass` in `src/themes/learning-themes.ts` — never hardcode them in pages.

## 3. Components (`src/components/ui/`)

| Component                                                    | Notes                                                                           |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| `icons.tsx`                                                  | Original 24px line-icon set; decorative unless `title` given                    |
| `button.tsx`                                                 | Variants primary/secondary/ghost/soft/accent; link styling via `buttonStyles()` |
| `badge.tsx`, `status-badge.tsx`                              | Status badges driven by `src/config/features.ts`                                |
| `card.tsx`, `section-heading.tsx`                            | Layout shells with heading hierarchy                                            |
| `progress.tsx`                                               | `role="progressbar"` with visible value text                                    |
| `xp-display.tsx`, `achievement-badge.tsx`                    | Gamification display primitives (preview only in Phase 3)                       |
| `stat-card.tsx`, `subject-card.tsx`                          | picture/adventure/dashboard variants                                            |
| `learning-activity-chart.tsx`                                | Bars + `sr-only` data table                                                     |
| `learning-path.tsx`                                          | Ordered steps with text state labels                                            |
| `tooltip.tsx`                                                | CSS-only, `aria-describedby`, focus-visible                                     |
| `modal.tsx`                                                  | Native `<dialog>` (focus trap, Esc, backdrop click)                             |
| `empty-state.tsx`, `loading-skeleton.tsx`, `error-state.tsx` | Status patterns                                                                 |

Brand components live in `src/components/brand/` (`Logo`, `BrandIcon`, `Mascot`).
Preview-specific pieces live in `src/components/preview/` (toolbar, nav, profile, footer, shell).

## 4. Accessibility rules (WCAG 2.2 AA target)

- Visible focus everywhere (`:focus-visible` 3px outline in `globals.css`); skip link in root layout.
- Touch targets ≥ 44px where practical; mobile menu traps by focus management + Esc handling.
- Landmarks: one `main` per page, labelled `nav`s, real heading order; anchor sections use
  `scroll-margin-top` so the sticky header never covers focused content.
- Charts/progress communicate via text + ARIA, never color/height alone; decorative SVGs are hidden.
- Status is never color-only (icons + text). Hindi gets taller line-height for Devanagari matras.
- Responsive: mobile-first grids collapse to single column; tables scroll within their card.

## 5. Patterns

- Feature status: only `available` for exercised frontend capabilities (`tests/config/features.test.ts`
  enforces this). Planned features render as labelled text, never fake buttons.
- Disabled preview actions use `aria-disabled` buttons with a “Preview only”/“Coming soon” cue —
  they are not links to unbuilt routes.
- All user-facing copy comes from `messages/en.json` / `messages/hi.json`; components must not embed
  English strings (except the GyaniChacha wordmark and proper nouns).
- Preview data comes from `src/data/preview/dashboard-data.ts` and is synthetic; it must never be
  wired to Firebase in Phase 3.

## 6. Not adopted

shadcn/ui, Lucide, Framer Motion and Storybook were deliberately not added in Phase 3: the component
set is small, original SVG icons keep licensing simple, and CSS motion suffices. Revisit only with
owner approval.
