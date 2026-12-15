# Phase 5J.5 Report — Simplified Authentication, Auto-Provisioning & 2-Step Onboarding

**Date:** 2026-12-15 · **Status:** Complete (emulator-verified). No Blaze activation,
no Functions deployment, no Storage provisioning, no cloud writes, no commits/pushes.
Phase 6/7 not started. Preceded by the inspection-only audit in
`docs/AUTH_AND_ONBOARDING_AUDIT.md`; architecture in
`docs/SIMPLIFIED_AUTH_ARCHITECTURE.md`, student guide in
`docs/STUDENT_REGISTRATION_GUIDE.md`, future parent-email assessment in
`docs/FUTURE_PARENT_EMAIL_REPORTING.md`.

## 1. What changed

### Registration & login (simplified)

- **Register** (`RegisterForm` rewritten): display name (optional), email,
  password with show/hide (pre-existing `PasswordInput`), and **one**
  adult-confirmation checkbox ("I confirm that I am 18 years or older…").
  Removed: the 3-way eligibility radio cards, confirm-password, remember-me,
  and the locked form. Google sign-in uses the same single checkbox.
  One line of guidance for under-18s replaces the dead-end card; no
  parent/guardian choice exists in ordinary signup.
- **Login**: eligibility gate removed entirely — Google is enabled directly.
  Email/password, remember-me, forgot-password unchanged.
- **Verification-send failure surfaced** (audit U-fix): `registerWithEmail`
  no longer swallows `sendEmailVerification` errors. It returns
  `{ user, verificationSent }`; on failure the register form shows a notice
  and the user can resend from `/verify-email` (60s cooldown). The account
  is still created; no email is falsely claimed sent.
- Deleted `src/components/auth/eligibility-gate.tsx` (legacy `auth.eligibility`
  message keys retained for compatibility but no longer rendered).

### Automatic trusted adult-student provisioning

- Server (`requestAccountProvisioning`): new creations now require
  `adultConfirmed: z.literal(true)` (schema-optional only so
  already-provisioned accounts stay idempotent). The users document records
  `adultConfirmed` + `eligibility { kind, accountPurpose, confirmedAt }`
  (declaration only — never presented as age proof).
- **Claim convergence:** an idempotent hit now re-asserts the custom claim
  matching the *stored* role (student/parent only) — stale claims self-heal
  with zero role conversion/escalation.
- Client triggers (intent-gated, sessionStorage hints only — never authz):
  - `home-service.resolveSignedInDestination`: after a verified sign-in with
    reason `not-provisioned`, adult intent present, and **not** contributor
    purpose, it calls provisioning once and re-reads the account. Failures
    fall through to `/account` (recoverable, no loop).
  - `AccountProvisioning` panel: one-time auto-attempt on mount under the
    same gates (covers verification completed via the email link), plus a
    migration fallback — a single adult checkbox + "Set up my account" for
    legacy/lost-intent accounts. **No account-type buttons remain.**
  - Contributor exclusion: the Become-a-contributor "Create an account"
    link sets `gyani.signupPurpose=contributor` (`ContributorRegisterLink`),
    which suppresses auto-provisioning, because contributor approval refuses
    already-provisioned roles and must run against an unprovisioned account.
- **Cloud awaiting-approval UX:** copy now reads "Your account is verified —
  Access is awaiting approval…" (`cloudTitle`/`cloudBody`, EN+HI). Users
  without staging membership still get `awaiting-backend-provisioning` from
  `getMyAccount` and never reach provisioning. No membership = no account
  creation, exactly as before.
- Verify page: "I've verified — check again" now routes through the bounded
  home resolver (auto-provisions, then lands on onboarding/dashboard/account).

### Onboarding (2 steps, catalogue-driven)

- New trusted bounded callable **`getOnboardingCatalogue`** (Spark allowlist
  80→81): verified/backend-gated; reads `boards` (≤50), `gradeConfigs` (≤100),
  `streams` (≤50), excludes archived, no composite indexes needed.
- Wizard rewritten to **2 steps**: (1) board + class, with stream shown
  inline **only when the catalogue configures streams** for that
  board+grade; (2) languages. Program step, separate stream step, and
  preferences/review steps removed (preferences remain in Profile).
  **No defaults:** board/grade start unselected (resumed drafts rehydrate);
  Next is disabled until a configured combination is chosen. Empty catalogue
  shows an honest empty state instead of fake CBSE/Class-6 defaults.
- Completion redirects straight to **`/dashboard`** (no preview detour).
- Backend association validation: when the catalogue is non-empty,
  save/complete/update validate board membership, grade-for-board, and
  stream-for-board+grade against Firestore (`validateCompleteProfileCatalogue`
  / `validateDraftAgainstCatalogue` in `academic-config.ts`); stream is
  required exactly when configured (including legacy below-11 configs).
  When the catalogue is completely empty (fresh fixtures), the legacy config
  lists remain the fallback so existing flows/tests keep working.
- Profile settings now derive board/grade/stream options from the same
  catalogue (saved values always remain selectable).

### Parent/guardian deferral (machinery retained)

- Ordinary signup: no parent choice; account panel: no parent button.
- **Retained unchanged:** `parentLinks`/`consents` records, consent state
  machine, per-call effective-access checks, Firestore rules helpers,
  provisioning parent branch, synthetic emulator fixture, Spark route
  hard-deny. Existing parent accounts still route to `/parent`; the emulator
  synthetic flow remains fully functional (drive 10/10) but is no longer
  reachable from ordinary signup. Real guardian verification remains the
  documented launch blocker.
- Future parent report-email linking: assessed only, not implemented —
  see `docs/FUTURE_PARENT_EMAIL_REPORTING.md`.

## 2. Migration safety

- Existing provisioned accounts: untouched. Idempotent provisioning returns
  the stored role regardless of the requested type or missing confirmation.
- Existing unprovisioned verified accounts: one-time fallback checkbox on
  `/account` (no repeated eligibility questions in normal flow).
- Guardian-managed learners, consent records, staging memberships, Super
  Admin account: untouched. No schema migration; new users fields are
  additive. No rules changes.

## 3. Verification (actual results, this workspace)

- `npm run lint` ✓ · `npm run typecheck` (root + functions) ✓ ·
  `npm run test` **180/180** ✓ (incl. catalogue pure-validation tests and
  allowlist 81) · `npm run build` ✓ (167 pages).
- Firebase targeted (isolated suite): **26/26** — provisioning (incl. new
  adult-without-confirmation rejection), onboarding (incl. new catalogue
  association test with seeded boards/gradeConfigs/streams, cleaned up
  after), dashboard.
- Browser drives (persistent emulator, synthetic fixtures):
  - `scripts/onboarding-check.mjs` **7/7** — auto-provision routing,
    catalogue-driven 2-step completion to `/dashboard` (adult + guardian via
    trusted-callable parent provisioning), EN/HI 320px overflow 0.
  - `scripts/auth-check.mjs` **15/15** — simplified register, verify routing,
    login without gate, Google, reset anti-enumeration, mobile.
  - `scripts/parent-check.mjs` **10/10** — retained parent machinery
    (REST-verified + trusted-callable provisioning, synthetic consent
    lifecycle, withdrawal).
  - Screenshots: `docs/screenshots/phase5j5*`. Manual snapshot
    `2026-12-15T09-22-28-555Z-phase5j5-drive-complete-manual`.

## 4. Known limitations (unchanged blockers)

- Adult confirmation is a self-declaration, not age proof; direct Auth API
  sign-ups remain possible if Console providers are open (launch control).
- Cloud journeys need owner staging membership + ADC; in-browser live cloud
  acceptance not claimed. No Functions deployed; Next.js trusted backend only.
- Catalogue reads are bounded scans (50/100/50); beyond that, indexed queries
  at deploy time. Boards with no gradeConfigs offer no classes (honest empty
  state) — owners configure classes in the Explorer first.
- Parent self-service signup is deferred; existing parent accounts and the
  emulator fixture keep working. Real guardian verification still blocks
  any cloud minor onboarding.
- Contributor applicants who already auto-provisioned as students still
  cannot be converted by approval (pre-existing); they need a separate
  contributor account — the intent gate prevents new cases via the
  Become-a-contributor path.
