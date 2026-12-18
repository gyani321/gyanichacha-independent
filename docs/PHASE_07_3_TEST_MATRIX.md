# Phase 7.3 verification

## Local environment

Windows, Next production server at 127.0.0.1 port 3001, demo-gyanichacha, disposable Auth and Firestore on 9099 and 8080. No Storage, Functions warm-up, import or export. The CLI started only Auth and Firestore with a 320 MiB Java heap and two active processors. Only synthetic accounts were used.

For reproduction start fresh demo emulators without persistence and a local production build using the demo project for both Firebase Admin and the public app. Set NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true and NEXT_PUBLIC_APP_ENV=development for build and start. Point FIRESTORE_EMULATOR_HOST and FIREBASE_AUTH_EMULATOR_HOST to the above loopback ports, set GCLOUD_PROJECT and FIREBASE_ADMIN_PROJECT_ID to demo-gyanichacha and TEST_NEXT_BACKEND=true. Run `node scripts/phase73-check.mjs` **first**. It refuses an existing user collection. The script seeds synthetic data and invokes the compiled authenticated handlers. Discard the disposable instance after testing.

## Automated checks

| Check | Result |
| --- | --- |
| npm run lint | Passed |
| npm run typecheck | Passed for Next and Functions |
| npm test -- --maxWorkers=1 --no-file-parallelism | 217 passed in 21 files |
| npm run build:hosted | Functions compiled, Next production build completed, 194 static pages |
| scripts/phase73-check.mjs | Six groups passed |
| Sequential Vitest Firebase suite | 16 passed in 4 files |
| git diff --check | Clean |

Integration command with the environment above

```sh
npx vitest run --config vitest.firebase.config.mts --maxWorkers=1 --no-file-parallelism tests/firebase/assessments.integration.test.ts tests/firebase/learning.integration.test.ts tests/firebase/phase7-awards.test.ts tests/firebase/phase7-route.test.ts
```

| Area | Local result |
| --- | --- |
| Board, grade and query limits | 101 inactive fixture rows ahead of the CBSE records. Legacy cbse_6 detected without duplicating the class. Classes 1 through 12 returned once each. All 12 completed onboarding. Classes 11 and 12 used the configured science stream. |
| Empty catalogue of lessons | Class 2 received an empty subject list. No lessons required to complete onboarding. |
| Draft and archive | Restored the archived lesson and question into new draft revisions. Original IDs and statuses remained intact. Unauthorized restore and direct archived publication denied. |
| Review and withdrawal | Withdrew pending and assigned work. Assignment cleared, edited, resubmitted, requested changes, resubmitted again and published. |
| Question creation | Exact English-only fractions fixture saved. Identical request replay returned the original ID. A different request with the same active statement conflicted. All seven types saved. Invalid numerical answer rejected. Private key document present and key fields absent from the revision. |
| Sets | Created a set from the question revision, submitted, reviewed, approved and published it. |
| Authorization | Verified Super Admin own queue actionable. Missing quality confirmation or reason denied. Audited approval checked for actor, revision, flag, reason and timestamp. Contributor and assigned reviewer self-approval denied. Out-of-scope creation denied. |
| Additional local API checks | A suspended Super Admin was denied at review start. After reactivation the same synthetic account separately reviewed, approved and published an external video, summary note and revision-notes resource. The class manager returned 12 CBSE records. |
| Published versions | Published question cannot be edited. New draft leaves the published source intact. Learning suite tested v1, hidden draft, v2 and unpublish. Existing assessment suite exercised sanitized delivery, grading, deadlines, replay and cross-account restrictions. |
| Rewards and transport | Nine assessment tests, five learning tests, one awards test and one route test. Includes XP, GyaniCoins, redemption deduplication, leaderboard eligibility and staging checks. |
| Chrome desktop | Two rows, duplicate, collapse, reorder, confirmed removal, required title focus, duplicate feedback, independent partial save, input preservation, retry, selected submission, explicit self-review and publication. Archived action menu opened and Escape dismissed it. |
| Chrome mobile | Hindi Question Bank and two-row editor at 390 × 844. No document overflow. Desktop used 1360 × 900. |

The Chrome harness restricted network access to loopback. It forwarded emulator callable requests to the local Next API with the signed-in user's token and used a browser-only CSP override for the emulator. No application security settings were changed. This checks the local UI and handlers. It does not exercise hosted infrastructure, production indexes or real records.

## Evidence

[Builder](screenshots/phase7-3/builder-en.png) · [Hindi mobile](screenshots/phase7-3/builder-hi-mobile.png) · [Review queue](screenshots/phase7-3/queue-en.png) · [Class preview](screenshots/phase7-3/classes-en.png)

## Findings during verification

The first learning run expected uppercase callable error strings. The Next transport returned equivalent lowercase hyphenated codes. The learning test now normalizes the spelling before comparing the same statuses. The allowlist test was updated from 113 to 114 with an explicit assertion for manageContentDraft. A temporary emulator helper caused a lint failure and was corrected. The first browser selector for collapse matched both the row and nested preview. Targeting the row summary confirmed collapse and expansion. The full Storage-dependent CMS integration suite and hosted staging were outside the executed matrix.
