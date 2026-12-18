# GyaniChacha Design System (Phase 6.3B)

Single source of truth: `src/styles/tokens.css` (Tailwind v4 `@theme`). No hardcoded palette values in components — use semantic utilities (`bg-canvas`, `bg-surface`, `text-ink`, `text-muted`, `border-border`, `bg-brand`, `text-brand-strong`, `bg-brand-soft`, success/warning/danger soft pairs).

## Palette (brand-aligned, Phase 6.3B)

| Token | Value | Use |
|---|---|---|
| `--color-brand` | `#694ACB` | Primary actions, active nav indicator |
| `--color-brand-strong` | `#5738B2` | Hover, strong text on soft bg |
| `--color-brand-soft` | `#EFEAFD` | Active nav, badges, soft buttons |
| `--color-canvas` | `#F8F5EE` | Page background |
| `--color-surface` | `#FFFFFF` | Cards, tables, panels |
| `--color-ink` | `#202033` | Primary text |
| `--color-muted` | `#71717A` | Secondary text (≥4.5:1 on white/canvas for body sizes) |
| `--color-border` | `#E5E0D8` | Hairline borders/dividers |

## Scopes

- `.admin-shell` (Phase 6.3A) and `.platform-shell` (Phase 6.3B) share the same compact overrides: radii `lg/md/xl/2xl/3xl/card = 0.5rem`, subtle card shadow. Applied to admin shell, public layout, student shell, auth layout, preview layout, contributor layout.
- Age themes (`.theme-little-explorers` etc.) still override brand/canvas/radius **inside** student dashboards only — layout/density differences come from `src/themes/` presentation config, never colour alone.

## Typography & spacing

- Display: Plus Jakarta Sans Variable; body: Inter Variable; Devanagari fallback Noto Sans Devanagari Variable (self-hosted, no external requests).
- Page titles `text-lg font-bold tracking-tight`; body `text-sm` in app surfaces; muted secondary text `text-xs/[13px]`.
- App content width: admin 1440px, student/contributor 1200px, public `container-page` 76rem.

## Components inventory

Buttons (`ui/button`: sm 36px / md 44px / lg 48px, radius-lg token, visible focus ring), inputs/selects (`admin-ui` classes: 40px, radius-md), `AdminTable` + `RowActionsMenu` (admin), `PageHeader`/`EmptyState`/`ErrorState`/`ConfirmInline`, segmented tab controls (rounded-lg container, soft active), sidebar nav (soft-purple active + inset indicator), account dropdowns, mobile drawers (overlay + Escape/focus), `StatusBadge`, `StatCard`, progress bars in onboarding (step indicator with `aria-current="step"`).

## Motion & accessibility

CSS transitions only (≤150ms color/hover); float animation only on dashboard mascot (`motion-reduce:animate-none`); global `prefers-reduced-motion` reset in globals.css. Focus-visible outlines on all interactive primitives; touch targets ≥36px (44px for primary student actions in Little Explorers via `min-h-14`).

## Rules for contributors

1. Never hardcode hex colours in components — add/adjust tokens.
2. New surfaces must use a shell scope (`.platform-shell` or `.admin-shell`) or student theme class.
3. Every list needs loading, empty, and error+retry states; failures never render as empty data.
4. All visible strings via next-intl (EN+HI parity enforced by tests).
5. No new dependencies for visuals without checking Render Free bundle impact.
