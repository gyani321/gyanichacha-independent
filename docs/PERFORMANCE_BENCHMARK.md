# Production-build benchmark

One Windows loopback Chrome observation per route and revision. Original local build followed by Next 16.5.2 with route-specific message catalogs, security headers and accessibility fixes. Auth and Firestore are isolated. Browser cache disabled, reduced motion, same fixture classes and fixed viewport per pair. Contributor and admin baseline resumed separately after correcting a selector. The harness intercepts local callable requests and bypasses CSP to measure the UI. Header assertions are separate. No field data or production SLA.

Each cell is baseline → candidate. JS is summed decoded script resource bytes excluding fetch initiators, HTML is decoded navigation body bytes, event is maximum observed interaction duration in the short keyboard window, API is intercepted POST count. Timings in ms. Shift is accumulated eligible layout shift during observation, a CLS diagnostic only. This is no substitute for field INP or full-session CLS.

| View | HTML bytes | JS bytes | TTFB | LCP | Shift | Event | API | Requests | Axe findings |
|---|---|---|---|---|---|---|---|---|---|
| home | 164484 → 80758 | 1388493 → 1388493 | 222 → 351 | 1252 → 1840 | 0.0029 → 0.0029 | 32 → 40 | 0 → 0 | 32 → 34 | 0 → 0 |
| student | 124627 → 87717 | 1686844 → 1690101 | 59 → 40 | 1724 → 1840 | 0.0454 → 0.0454 | 40 → 48 | 4 → 4 | 78 → 79 | 1 → 0 |
| hindi | 254114 → 95511 | 1357683 → 1357683 | 127 → 146 | 1088 → 936 | 0.0012 → 0.0012 | 32 → 24 | 0 → 0 | 29 → 30 | 0 → 0 |
| explorers | 206680 → 139751 | 1582597 → 1585854 | 42 → 67 | 964 → 948 | 0.2461 → 0.2461 | 24 → 24 | 4 → 4 | 56 → 57 | 1 → 0 |
| champions | 124627 → 87717 | 1597451 → 1600708 | 54 → 19 | 1240 → 716 | 0.132 → 0.132 | 16 → 24 | 4 → 4 | 59 → 60 | 1 → 0 |
| achievers | 124627 → 87717 | 1686844 → 1690101 | 33 → 25 | 1160 → 1376 | 0.0453 → 0.0453 | 32 → 32 | 4 → 4 | 76 → 77 | 1 → 0 |
| writer | 127211 → 124302 | 1440325 → 1440325 | 140 → 2691 | 1080 → 3876 | 0.0306 → 0.0306 | 224 → 24 | 6 → 9 | 51 → 51 | 0 → 0 |
| admin | 109266 → 106348 | 1659979 → 1660163 | 54 → 128 | 1612 → 1420 | 0.0239 → 0.0239 | 24 → 16 | 3 → 3 | 69 → 69 | 0 → 0 |

Home and Hindi use desktop and mobile respectively. Learners cover grades 6 desktop, 2 Hindi phone, 8 tablet and 11 desktop. Writer uses tablet, admin desktop. All observed Tab focus and no horizontal overflow. All four previously unnamed account controls now pass automated checks. No browser exceptions recorded by the harness. Screen-reader usability and production hydration still require manual checks.

The original root serialized the entire translation dictionary. Public pages now omit auth and preview, student pages omit administration and most CMS strings. This reduced measured HTML. It did not shrink the measured JS. Public English, desktop student, grade 11 and writer LCP increased. Writer requests were higher and startup varied. Recheck under controlled load before attributing causality. The grade 2 and 8 observations still show shifts as authenticated content replaces placeholders. Profile data-dependent geometry before changing skeleton heights across themes. No general speed claim.

Readiness polling took 3947 and 3070 ms in baseline runs and 4853 ms in candidate. Windows Next process working-set samples were 164433920 and 216866816 bytes before and 156848128, 224157696 and 178561024 after. These are incidental samples with different request timing, not peaks. Verify cold wake, warm p75 and concurrent pressure on authorized staging.

App Router uses cache components, static and partially rendered pages with interactive auth boundaries. Keep local fonts, existing image variants, current route loading states and lazy PDF import. Inspect JS cost of Firebase and auth on public routes before deferring navigation identity. Keep large reports on demand. Admin now uses a field-masked getAll for up to 20 account rows instead of serial awaits, plus an exact filtered profile count. This reduces network round trips but still bills document reads and aggregation. Do not extrapolate engagement from three learners.

Reproduce with scripts/phase83-verify.mjs baseline on the old artifact with the measurement harness, then build and candidate. Local JSON files phase11-before, phase11-before-extra and phase11-after under .agent-local are disposable. See phase-11 screenshots for the candidate.
