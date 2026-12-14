# Bulk Import Guide (Phase 5H)

Website-only import at `/admin/import` (and contributor-scoped content imports require the
callable directly with scope checks; structure imports require `content.write`).

Flow: choose type → download template (CSV generated in-browser) → upload CSV or JSON
(browser-parsed, ≤200 rows, no formula evaluation) → server **dry-run** validates every row
(zero writes) → preview per-row results → **Confirm** processes sequentially, writes
`importJobs/{hash(caller+importKey)}` with per-row results → download failed-rows CSV
(formula-injection-safe: cells starting `= + - @` are escaped).

Idempotency: re-confirming the same `importKey` replays stored results without rewrites.
Duplicates (chapter/topic codes, question statement hashes) are reported as
`skipped_duplicate`, never overwritten. Imported content always starts as `draft` and passes
the same scope/asset/validation path as interactive creation; publishing still requires review.
XLSX is intentionally unsupported: no vetted parser dependency exists in the repo (and known
prototype-pollution history in common XLSX parsers) — CSV/JSON cover the workflow.
File-backed rows reference already-verified `assetId`s; the importer never fetches URLs
(external videos are validated by ID parsing only).
