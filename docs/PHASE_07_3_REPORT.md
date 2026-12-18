# Phase 7.3 · CMS workflow, academic configuration and administration

Local implementation on the Phase 7.2 identity. No live Firebase records were inspected or changed. No deployment, billing, commit, push, persistent emulator import or export, or Phase 8 work.

## Findings and changes

**Missing classes.** Both onboarding and profile validation depend on board/class configurations. The wizard builds its options from gradeConfigs when the catalogue exists. Publishing a lesson does not add a grade. The checked-in cloud reference manifest is partial. The earlier reader stopped at 100 documents, and two ID conventions exist for a single board/class pair. The owner’s exact hosted records remain unknown. Paging now avoids silent truncation. Board and activity filters are applied consistently to onboarding. Setup and stream association recognize existing board/grade pairs. Classes with no lessons can complete setup and see an informative empty state.

**Owner action.** Review [academic setup and conditional dry run](ACADEMIC_ONBOARDING.md) before any approved change. If CBSE really has only the six reported active classes and no archived or disabled records for the others, the proposed change is six additions (2, 3, 4, 5, 9, 10) and zero updates. Existing senior streams should be retained. The screenshot is from a fully configured synthetic board. No automatic cloud backfill runs.

**Missing actions.** Some hosts omitted edit handlers. Archived records had no path back to a working draft. A positioned menu could be clipped inside the scrolling table. The library now owns edit hydration and lifecycle actions across studios. In-flow menus, confirmation, status filtering and edit controls share the same authorized operations. See [action matrix](CMS_CONTENT_LIFECYCLE.md).

**Review.** The previous role-independent own-work denial is replaced by an explicit Super Admin exception, enforced on the server. The quality checkbox and reason apply to self-approval. It is separately audited and labelled. Existing pending work can be reviewed without a data migration. Publishing still requires approval. Historical revisions, attempts, learning references and key documents are preserved. Assessments retain their existing direct administrative publication process.

**Question save investigation.** Before changes, the exact English-only pizza MCQ was submitted through the compiled local Next route against isolated CBSE, mathematics, fractions and equivalent-fractions fixtures. Creation returned HTTP 200. A repeated creation returned 409. Hindi was optional, the four labels and option identifiers validated, the declaration and marks passed and key persistence succeeded. The hosted generic failure was **not reproduced**. The available evidence cannot distinguish a missing production index, a conflict or a transport failure on that request.

Confirmed defects included a duplicate check using a multiple-field inequality without a corresponding checked-in composite index, loss of the resolved chapter subject on write, reused option IDs after removal, and generic UI fallback for rejected saves. The query now uses equality fields and checks status in the transaction. Input and key validation precede writes. The UI classifies known errors and uses an opaque reference for unexpected Next failures. The emulator cannot prove a hosted index failure. If this recurs after a separately authorized release, collect only the operation, time, status and safe reference.

**Question workspace.** The existing schema, validation and separate answer-key store serve single questions, serial batches and sets. Independent request IDs protect unchanged creation retries in the current workspace. Rows preserve input after failures. Save before leaving or switching tabs. Approved or published question revisions can be assembled into sets. The import architecture already includes question CSV and JSON validation. XLSX has no compatible decoder in that path.

## Verification

See [the test matrix and screenshots](PHASE_07_3_TEST_MATRIX.md). The API checks covered all six CMS content types. Local Chrome tested the English desktop and Hindi mobile flows. No hosted infrastructure or Storage-dependent upload workflow was exercised.

## Changed and added files

- `docs/ACADEMIC_ONBOARDING.md`
- `docs/ADMIN_CMS_GUIDE.md`
- `docs/ADMIN_USER_GUIDE.md`
- `docs/API_CONTRACTS.md`
- `docs/CHANGELOG.md`
- `docs/CMS_ARCHITECTURE.md`
- `docs/CMS_CONTENT_LIFECYCLE.md`
- `docs/CMS_PERMISSION_MATRIX.md`
- `docs/CMS_SECURITY_REVIEW.md`
- `docs/CONTENT_REVIEW_WORKFLOW.md`
- `docs/DECISIONS.md`
- `docs/HANDOVER.md`
- `docs/KNOWN_ISSUES.md`
- `docs/PHASE_07_3_REPORT.md`
- `docs/PHASE_07_3_TEST_MATRIX.md`
- `docs/PHASE_07_TRACKER.md`
- `docs/PROGRESS.md`
- `docs/QUESTION_BANK_ARCHITECTURE.md`
- `docs/REVIEWER_USER_GUIDE.md`
- `docs/ROADMAP.md`
- `docs/SECURITY.md`
- `docs/TESTING_STRATEGY.md`
- `docs/screenshots/phase7-3/builder-en.png`
- `docs/screenshots/phase7-3/builder-hi-mobile.png`
- `docs/screenshots/phase7-3/classes-en.png`
- `docs/screenshots/phase7-3/queue-en.png`
- `functions/src/index.ts`
- `functions/src/modules/accounts/academic-config.ts`
- `functions/src/modules/accounts/onboarding.ts`
- `functions/src/modules/cms/content.ts`
- `functions/src/modules/cms/imports.ts`
- `functions/src/modules/cms/review.ts`
- `functions/src/modules/cms/shared.ts`
- `functions/src/modules/cms/workflow.ts`
- `functions/src/modules/curriculum/curriculum.ts`
- `messages/en.json`
- `messages/hi.json`
- `scripts/phase73-check.mjs`
- `src/app/api/backend/[callable]/route.ts`
- `src/components/admin/admin-shell.tsx`
- `src/components/admin/admin-ui.tsx`
- `src/components/admin/curriculum-explorer.tsx`
- `src/components/admin/curriculum-views.tsx`
- `src/components/cms/content-form.tsx`
- `src/components/cms/content-library.tsx`
- `src/components/cms/content-manager.tsx`
- `src/components/cms/content-studio.tsx`
- `src/components/cms/question-bank.tsx`
- `src/components/cms/question-builder.tsx`
- `src/components/cms/question-set-form.tsx`
- `src/components/cms/review-publish.tsx`
- `src/components/cms/review-views.tsx`
- `src/components/cms/shared.tsx`
- `src/components/cms/use-cms-error.ts`
- `src/lib/firebase/callable-transport.ts`
- `src/server/backend-guard.ts`
- `src/server/backend-handlers.ts`
- `src/services/cms/cms-service.ts`
- `tests/config/cms-workflow.test.ts`
- `tests/config/onboarding-config.test.ts`
- `tests/config/spark-backend.test.ts`
- `tests/firebase/cms.integration.test.ts`
- `tests/firebase/learning.integration.test.ts`
