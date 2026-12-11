# Phase 3 Report — Brand Identity, Design System and Four UI Previews

**Date:** 2026-12-10
**Phase:** 3 of 12 — owner-approved, frontend-only
**Status:** Complete. Phase 4 has not been started.

## 1. Executive summary

Phase 3 delivered a provisional brand identity, a semantic design-token system, a reusable component
set, a bilingual (English/Hindi) public landing page, and four genuinely distinct, synthetic,
read-only dashboard previews for Classes 1–12. No authentication, lessons, assessments, rewards,
payments, AI, deployment or billing were implemented. The Firebase emulator foundation from Phase 2
is unchanged and was re-validated.

## 2. Brand identity

- Name/tagline: GyaniChacha — “Har Class Ka Smart Learning Partner” (see `docs/BRAND_GUIDELINES.md`).
- Logo: purple rounded square, amber spark, open book; lockups in `public/assets/brand/`, generated
  by `scripts/generate-brand-assets.mjs`; React `Logo`/`BrandIcon` in `src/components/brand/logo.tsx`.
- Mascot “Chacha”: original SVG, five expressions (neutral, welcoming, encouraging, celebration,
  thinking); decorative by default with localized alt only when meaningful.
- Palette: warm canvas `#fffaf2`, ink `#24243e`, brand purple `#6c50cd`, amber accent `#ffb340`
  (text uses strong variants for AA contrast). Typography: Plus Jakarta Sans (display), Inter
  (body), Noto Sans Devanagari (Hindi), all self-hosted via `@fontsource-variable/*`.

## 3. Pages and routes

| Route                                      | Purpose                                                                                                                                                                 |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/en`, `/hi`                               | Public landing page (hero, class explorer, how it works, features, age-adaptive themes, learn-and-earn, parents, boards, premium preview, FAQ, status strip, final CTA) |
| `/en/preview`, `/hi/preview`               | Preview index grouped by theme (`noindex`)                                                                                                                              |
| `/[locale]/preview/class/1..12`            | Four dashboards by grade band; invalid grades return the localized 404                                                                                                  |
| `/[locale]/dev/firebase`                   | Phase 2 diagnostics, development-only (404 in production)                                                                                                               |
| `/robots.txt`, `/sitemap.xml`, `/icon.svg` | SEO/brand assets                                                                                                                                                        |

## 4. Theme system

Configuration-driven (`src/themes/`): exhaustive grade mapping (unchanged), `ThemePresentation`
(palette class, navigation, density, achievement style, focus, motion, mascot presence, swatches,
leaderboard policy). Details in `docs/THEME_ARCHITECTURE.md`.

## 5. Four previews

1. **Little Explorers (1–3):** top pill navigation, picture-first subject cards, star collection,
   week chart; prominent mascot; no rankings anywhere.
2. **Young Explorers (4–6):** sidebar + mission hero, subject adventures, chapter learning path,
   achievement collection, private missions note.
3. **Knowledge Champions (7–9):** sidebar dashboard, subject mastery bars, XP/level card, badges,
   weekly challenge, synthetic leaderboard with rank derived from scores.
4. **Future Achievers (10–12):** compact workspace, stat cards, timetable table, progress, mock
   chart, revision priorities, weak topics, mistake notebook, career prompts; no invented exam dates.

All previews share a toolbar (locale switcher, previous/next class, class select, details dialog on
the native `<dialog>`), demo badges, and a footer reminder. Data is synthetic
(`src/data/preview/dashboard-data.ts`) and Firebase is never read or written.

## 6. Internationalization

`next-intl` 4.17.2, `localePrefix: "always"`, locales `en`/`hi`, `NEXT_LOCALE` cookie, `src/proxy.ts`,
static rendering via `next/root-params`. `messages/en.json` and `messages/hi.json` have enforced
shape parity (keys, array lengths, types) and no empty strings; tests also verify real translation
of key copy. Hindi uses Noto Sans Devanagari with taller line-height.

## 7. Accessibility and responsiveness

WCAG 2.2 AA target: skip link, landmarks, real heading order, visible focus, ≥44px targets,
keyboard-operable menus/dialogs, charts with screen-reader tables, progress with text values,
status never color-only, `prefers-reduced-motion` disabling non-essential motion, sticky-header
scroll offsets, mobile-first layouts from 320px. Verified visually via screenshots
(`docs/screenshots/phase3/`: landing EN desktop/mobile, landing HI desktop, preview index,
Classes 1/6/7/10 desktop, Class 6 mobile). Note: some dev-server captures include the Next.js
“Compiling” dev badge.

## 8. SEO

Localized title/description/canonical/hreflang, Open Graph + Twitter cards with the generated
cover, FAQ JSON-LD mirroring visible text, `robots.txt` (previews/dev/api disallowed) and
`sitemap.xml` (locale homepages only). Preview pages are `noindex`.

## 9. Firebase preservation

Phase 3 did not modify `firebase.json`, rules, indexes, `functions/`, emulator/seed scripts or
Phase 2 tests. Emulator validation on 2026-12-10: `npm run test:firebase:run` with emulator host
env vars against the running Emulator Suite — **36/36 tests passed** (the `emulators:exec` wrapper
cannot start while emulators are already running; see `docs/KNOWN_ISSUES.md` #22). Nothing was
deployed, billed or reset.

## 10. Validation results (2026-12-10)

| Check                                       | Result                                                            |
| ------------------------------------------- | ----------------------------------------------------------------- |
| `npm run lint`                              | Passed                                                            |
| `npm run typecheck`                         | Passed (root + Functions)                                         |
| `npm run test`                              | Passed — 65 tests, 5 files                                        |
| `npm run test:firebase:run`                 | Passed — 36 tests, 4 files (running emulators)                    |
| `npm run functions:build`                   | Passed                                                            |
| `npm run build`                             | Passed — localized static pages, previews, robots/sitemap         |
| `npm run format` (scoped) + re-lint/re-test | Passed                                                            |
| Runtime smoke (`localhost:3001`)            | `/en`, `/hi`, previews 200; invalid class 404; robots/sitemap 200 |
| `npm audit --omit=dev`                      | 0 vulnerabilities                                                 |

## 11. Known issues and owner decisions needed

- Brand values (palette, logo, mascot, typefaces) are provisional pending owner approval.
- Legal/privacy review remains a launch blocker for real student data.
- `dynamicParams` is incompatible with `cacheComponents` and was removed; invalid grades rely on
  `parseGrade` + `notFound()`.
- Future `firebase-tools` major will require Java 25 (Java 22 works now).
- Recommended next step: owner review of brand/previews, then explicit approval before Phase 4
  (authentication, parental consent, onboarding). Do not start Phase 4 without approval.

## 12. How to run

```bash
npm install
npm run firebase:emulators   # terminal 1 (Emulator UI: http://localhost:4000)
npm run dev -- -p 3001       # terminal 2 (app: http://localhost:3001/en)
npm run validate             # lint + typecheck + tests + functions build + build
```

All Phase 3 changes are uncommitted in the working tree; no remote or push is configured.
