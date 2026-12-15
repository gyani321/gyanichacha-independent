# Phase 5J.4 Tracker — recoverable checkpoints

Update after each module. Backend changes require `npm run functions:build` before
emulator/browser verification (watcher reloads are unreliable on this workstation —
restart the persistent suite instead of touching files).

| Module | Scope | Status |
| ------ | ----- | ------ |
| Audit | `docs/ADMIN_UX_AUDIT.md` from source inspection | ✅ Done |
| A | Navigation reorg (WORKSPACE/MANAGEMENT/TOOLS), `admin-ui.tsx` patterns, Settings page, legacy route presets | ✅ Done (lint/typecheck/unit green) |
| B | Explorer topic → learning-content expansion, Add/Open content with preset context, loaded-only coverage sublabels | ✅ Done (with C) |
| C | Content Studio (one Create, tabs, shared filters incl. language, pagination, breadcrumb/author rows); ContentForm presets + edit hydration + block editor/preview + unsaved protection + Spark upload gating | ✅ Done (lint/typecheck/unit green) |
| D | Question Bank tabs (questions/sets, duplicate, add-to-set, ordered set editing); unified Review & Publish workspace with preflight | ✅ Done |
| E | Contributor scope picker (no free-text); Users & Access + tester callables (`listCloudTesters`, `grantCloudTester`, `revokeCloudTester`) | ✅ Done |
| F | Overview actionable redesign + server coverage counts; Import & Export workspace (+structure CSV export); final regression + docs | ✅ Done (integration 35/35; browser evidence across split drives — see report §3) |

## Checkpoint log

- Audit complete: headline defects C1 (triple managers on Notes), F1 (edit forms don't
  hydrate), U1 (free-text scopes), A1/A2 (no tester UI), C5 (silent 50-cap), R1/R3
  (split review/publishing, no preflight/history), O1/O2 (stat-card overview).
