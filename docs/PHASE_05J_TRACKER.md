# Phase 5J Tracker — Real Firebase Spark Integration & Future Blaze Preparation

**Started:** 2026-12-13 · **Baseline:** v0.12.0 working tree on `d09a7a4` · **Owner decision:** Blaze postponed (₹3,000 prepayment); Spark only, no billing.

## Verified at intake (read-only)

- Phase 5 CMS tree uncommitted on `main` @ `d09a7a4`; preserved, not repeated.
- `(default)` Firestore present (STANDARD/FIRESTORE_NATIVE); **remote indexes = []**; web app `1:976320644909:web:baa10374184c15165cb5a4` matches `.env.cloud.local`.
- CLI has no rules-list command → remote rules/collections pending owner Console/ADC check.
- Official docs: App Check web = reCAPTCHA Enterprise (10k/mo free on Spark); Functions asia-south1 = Gen2 Tier-2.

## Checkpoints

| # | Task | Status |
|---|------|--------|
| 1 | State recovery, tracker, HANDOVER | ✅ Done |
| 2 | Two isolated environments; `dev:cloud` emulator-free | ✅ Verified (locks + probe) |
| 3 | Real cloud Auth (code) | ✅ Code done; Console + manual battery pending owner |
| 4 | Resolver Spark states + cloud hub | ✅ Done + unit-tested |
| 5 | Firestore connectivity + reference tool | ✅ Probe `permission-denied` (reachable); tool dry-run only, not executed remotely |
| 6 | Capability system | ✅ Done + wired |
| 7 | Accounts gate split (default-deny staging) | ✅ Done; synthetic stays emulator-only |
| 8 | Region asia-south1 + resources | ✅ Done; emulator-probed 200; not deployed |
| 9 | Cloud admin bootstrap | ✅ Tool done (dry-run default); not executed |
| 10 | Storage prep | ✅ Documented; no bucket/scanner |
| 11 | App Check prep | ✅ Done; enforcement off |
| 12 | Other free services | ✅ Evaluated; none integrated |
| 13 | Real verification | ◐ Read-only items cloud-verified; account/email battery pending owner (§5 of report) |
| 14 | Local regression | ✅ lint/typecheck/unit 155/155/targeted integration 21/21/build |
| 15 | Docs | ✅ Report + integration/capability/upgrade docs + all updates listed in report |

## Restrictions honoured

No Blaze/billing, no Functions deploy, no Storage bucket, no rules/index deploy, no remote writes, no emulator-data import, no real child data, no synthetic guardian verification in cloud, no commits/pushes.

**Last updated:** 2026-12-13 (complete pending owner Console/manual verification)
