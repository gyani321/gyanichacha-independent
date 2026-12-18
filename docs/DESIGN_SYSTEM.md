# GyaniChacha design system · Phase 7.2

[Brand guidelines](BRAND_GUIDELINES.md) document the approved palette, artwork, typography and contrast checks. The implementation lives in [tokens.css](../src/styles/tokens.css). Use semantic Tailwind utilities throughout. Public editorial layout, hero cropping and feature strips live in [academic.css](../src/styles/academic.css).

## Scopes

- Public, authentication, student and contributor workspaces share platform-shell. Admin retains the 6.3A sidebar, header, compact tables and permission-aware navigation. Both scopes inherit the forest, ivory and copper palette and use compact corners.
- Little Explorers uses lighter greens and peach, Young Explorers uses teal-green and warm yellow, Knowledge Champions uses leaf and sage, and Future Achievers uses deep green and quiet neutrals. Each theme preserves its grade mapping, navigation model, density and existing achievement behaviour.

## Typography and spacing

- Use Lora for editorial titles, Inter for application titles and body copy, and Noto Sans Devanagari for Hindi. Fonts are locally bundled.
- Page titles `text-lg font-bold tracking-tight`; body `text-sm` in app surfaces; muted secondary text `text-xs/[13px]`.
- App content width: admin 1440px, student/contributor 1200px, public `container-page` 76rem.

## Components inventory

Buttons (`ui/button`: sm 36px / md 44px / lg 48px, radius-lg token, visible focus ring), inputs/selects (`admin-ui` classes: 40px, radius-md), `AdminTable` + `RowActionsMenu` (admin), `PageHeader`/`EmptyState`/`ErrorState`/`ConfirmInline`, segmented tab controls (rounded-lg container, soft active), sidebar nav (sage active + inset indicator), account dropdowns, mobile drawers (overlay + Escape/focus), `StatusBadge`, `StatCard`, progress bars in onboarding (step indicator with `aria-current="step"`).

## Motion & accessibility

Use brief colour transitions and the global `prefers-reduced-motion` reset in globals.css. Focus-visible outlines on all interactive primitives; touch targets ≥36px (44px for primary student actions in Little Explorers via `min-h-14`).

## Rules for contributors

1. Never hardcode hex colours in components — add/adjust tokens.
2. New surfaces must use a shell scope (`.platform-shell` or `.admin-shell`) or student theme class.
3. Every list needs loading, empty, and error+retry states; failures never render as empty data.
4. All visible strings via next-intl (EN+HI parity enforced by tests).
5. No new dependencies for visuals without checking Render Free bundle impact.
