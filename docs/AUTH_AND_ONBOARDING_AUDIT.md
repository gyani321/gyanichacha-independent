# Authentication, Registration & Onboarding Audit — GyaniChacha

**Date:** 2026-12-15 · **Inspection only.** No code was changed for this audit.
All statements below were verified against the current source (file paths in §15).
Where docs and code disagree, code wins and the discrepancy is noted.

---

## 1. Executive summary

- Authentication is **one Firebase Auth identity per adult**, shared by every
  role. There is no separate parent/student/staff login system — roles live in
  Firestore (`users/{uid}.role`) plus a mirrored custom claim, assigned only by
  trusted server operations.
- Registration is two acts, not one: (1) create the Firebase Auth identity,
  (2) **provision** a `users/{uid}` document by pressing a button on `/account`.
  Until step 2 completes, the user is verified-but-unprovisioned and every
  product surface parks them at `/account`. This is the single biggest source
  of "I registered but can't get in" confusion.
- Minors **never** get Auth accounts in this design. A parent provisions a
  `parent` account, creates guardian-managed learner profiles (no Auth
  identity for the child), passes synthetic verification (emulator only),
  grants consent, and only then can onboarding/dashboard access unlock.
- On Spark today, verified testers additionally need an active
  `stagingTesters/{uid}` membership (now manageable in **Users & Access**,
  Phase 5J.4). Without it, `getMyAccount` reports
  `awaiting-backend-provisioning` and the account page shows a waiting panel.
- The owner's instinct is correct: most complexity is **not** in Firebase
  Auth itself but in the eligibility gate (3 choices before the form unlocks),
  the separate provisioning step with its own adult/parent choice, a 5-step
  onboarding wizard whose step 1 is decorative, and a parent dashboard that
  doubles as the consent-management console.

## 2. Complete existing signup process

Route: `/[locale]/register` (`src/app/[locale]/(auth)/register/page.tsx` →
`RegisterForm`). The page is wrapped in an auth card (`AuthCardShell`).

### Screen inventory (in order)

1. **Environment notice** — emulator: "sign-in uses the local emulator with
   synthetic adult test accounts only"; cloud: real-Firebase explanation
   (`DevEnvironmentNotice` in `auth-ui.tsx`, mode-derived).
2. **Eligibility gate** (`EligibilityGate`, radio cards, **required before
   anything else**):
   - *Adult learner (18 or older)* — enables the form.
   - *Parent / guardian* — enables the form; stored as session intent.
   - *Under 18* — enables nothing. Selecting it shows a locked panel:
     "a verified parent/guardian must create and manage your account"
     (cloud copy) / synthetic-fixture copy (emulator). No minor self-service
     path exists, by design.
   The gate is a **self-declaration only** — it is not proof of age, sets no
   server state, and does not stop direct Firebase Auth API sign-ups
   (documented launch limitation, `AUTHENTICATION.md`).
3. **Registration form** (disabled until adult/parent chosen):
   - Display name — optional
   - Email — required, plausibility-checked client-side
   - Password — required, policy ≥ 8 chars (`validatePasswordPolicy`)
   - Confirm password — required, must match
   - Remember me — checkbox, default **on** (local vs session persistence)
   - **Create account** button
4. **Or divider → Google Sign-In** button (disabled until eligibility chosen)
   + hint text.
5. **Sign-in link** footer.

There are **no terms/privacy checkboxes** on registration. Consent concepts
exist only inside the guardian flow (§5); adult learners accept nothing at
signup. (Legal review is a known launch blocker — `KNOWN_ISSUES.md` #15.)

### Email/password path

`RegisterForm.handleSubmit` → `auth-service.registerWithEmail`:
`setPersistence` (remember ? local : session) →
`createUserWithEmailAndPassword` →
optional `updateProfile(displayName)` → `sendEmailVerification` (fire-and-forget,
errors swallowed) → stores `gyani.accountIntent` (`adult-learner`|`parent`) in
`sessionStorage` → `router.push("/verify-email")`.

### Google path

`signInWithGoogle` (popup, `GoogleAuthProvider`). Google identities arrive
email-verified. If verified → `signedInHomePathBounded()` (server-state
resolver, §3); else → `/verify-email`. The eligibility choice only stamps the
session intent; it does not change what Google creates.

### Email verification screen (`/verify-email`, `VerifyView`)

Shows the account email, **resend** button with a 60s client cooldown, and a
**I've verified — continue** action that reloads the Firebase user
(`refreshEmailVerification`) and then routes via the same resolver. In the
emulator the verification link is the Auth Emulator UI/OOB flow; in cloud it
is a real Firebase email. Auth-state listener also auto-reloads an
unverified restored session once per UID (`auth-provider.tsx`).

## 3. Complete existing login process

Route `/[locale]/login` (and `/admin/login`, which is the same `LoginForm`
with `afterLoginPath="/admin"`).

- **Email + password** (required, plausibility check only), **Remember me**
  (default on → `browserLocalPersistence`; off → `browserSessionPersistence`),
  **Forgot password?** link, submit → `signInWithEmail`.
- **Google Sign-In** — but only after picking Adult/Parent in the same
  eligibility gate rendered *below* the email form (`googleDisabled` logic).
- After any successful sign-in: unverified → `/verify-email`; verified →
  `signedInHomePathBounded(intended)` — a 4-second-bounded server-state
  resolution (falls back to `/account` on timeout/failure, by design for
  slow emulator first-hits).
- **Password reset** (`/forgot-password`): single email field; always shows
  the same confirmation (anti-enumeration — `sendPasswordReset` pretends
  success for unknown accounts).
- **Session restoration**: `AuthProvider` subscribes to `onAuthStateChanged`,
  summarises the user (never tokens), sets
  `authenticated | verification-required | unauthenticated | error`, reloads
  once per UID if a restored session looks stale-unverified, and exposes a
  60s resend cooldown. No manual token storage anywhere.
- **Role resolution** is never client-side: `home-service` calls
  `getMyAccount` (+ `getAdminContext` for staff permissions, +
  `getOnboardingState` for students), then the pure `resolveHome` decides.

### Routing matrix (verified user → destination)

| Account state | Destination | Reason |
| --- | --- | --- |
| Unauthenticated (any) | `/login` (or `/admin/login` if intended admin path) | `unauthenticated`/`admin-login` |
| Auth-state error | recoverable error panel at `/account` (no loop) | `auth-error` |
| Email unverified | `/verify-email` | `verification-required` |
| Cloud, no staging membership / backend gate fails | `/account` waiting panel (`CloudAccountHub` copy) | `awaiting-backend-provisioning` |
| Verified, Auth identity only (**not provisioned** — no `users` doc) | `/account` → provisioning panel (pick Adult learner / Parent) | `unprovisioned` |
| Provisioned but `accountStatus != active` (suspended/blocked) | `/account` blocked panel | `blocked-account` |
| Super Admin / Admin (`admin.overview`) | `/admin` (overview) | `staff-overview` |
| Editor / Reviewer (no overview) | `/admin/curriculum-explorer` | `staff-content` |
| Parent (`role=parent` or kind=parent) | `/parent` | `parent` |
| Contributor | `/contributor` (studio home) | `contributor` |
| Student, onboarding incomplete | `/onboarding` | `onboarding-incomplete` |
| Student, onboarding complete | `/dashboard` | `onboarding-complete` |
| Account record load failure | `/account` recoverable error (Retry), **not** type selection | `account-unavailable` |

Staff landing uses **server permissions when available**
(`getAdminContext`), falling back to the client mirror
`permissionsForRoleLocal` (parity-tested against the server matrix).

## 4. Account provisioning (why verified users can't reach the dashboard)

Registration creates **only** a Firebase Auth identity. Provisioning is a
second, mandatory, server-side step:

`requestAccountProvisioning` (`functions/.../provisioning.ts`):
`assertBackendAccountAccess` (emulator: pass; cloud: staging flag + project
pin + verified email + active `stagingTesters/{uid}` re-read) →
`requireVerifiedEmail` → strict `{accountType: "adult-learner"|"parent",
interfaceLanguage?}` → transaction: if `users/{uid}` exists, return it
unchanged (idempotent, **cannot escalate** by re-requesting another type);
else create `users/{uid}` with server-set `role` (`student`/`parent`),
`accountKind`, `accountStatus:"active"`, `adminScopes:[]`, display fields —
then `setCustomUserClaims(uid,{role})` **outside** the transaction → audit.

So a newly verified user lands on `/account`, which renders
`AccountProvisioning` (type buttons, intent preselected from the signup
gate). Only after this does `getMyAccount` report `provisioned:true`, the
resolver routes students to onboarding, and `getOnboardingState` can create
`studentProfiles/{uid}`. **Provisioning failure modes that look like
"stuck":** unverified email (button replaced by verify CTA), missing staging
membership in cloud (`awaiting-backend-provisioning` panel, no buttons),
backend unavailable (recoverable error panel), already-provisioned-as-other-type
(idempotent return — the UI then shows the *existing* role's panel).

Custom claims: `role` claim set at provisioning (student/parent) and by
admin bootstrap/contributor approval for staff/contributor roles. Firestore
rules deliberately still recognise only the legacy `admin` claim (ADR-034);
all privileged reads/writes go through callables that re-read `users/{uid}`.

## 5. Parent / guardian architecture

### Why it exists

Child-privacy law/policy: minors must not hold accounts; a verified adult
guardian owns consent. The design (Phase 4B.3) therefore has **parents as
the Auth identities** and children as Firestore-only learner profiles.

### Records & link mechanics

- `users/{parentUid}` — role `parent`, kind `parent`.
- `studentProfiles/{learnerId}` — kind `guardian-managed-learner`,
  `learnerId = hash(parentUid + idempotencyKey)`, **independent of any Auth
  UID** (the child has no login). Starts `status:"pending_consent"`,
  zeroed economy, `ageBand:"guardian_managed"` (dev marker — no age is
  inferred or recorded).
- `parentLinks/{parentUid}_{learnerId}` — deterministic ID
  (`parentLinks/$(uid)_$(studentId)` in rules helpers), starts `pending`,
  `permissions:{viewProgress:false, manageSubscription:false,
  manageConsent:true, managePrivacy:false}`.
- `consents/consent_{learnerId}` — consent state machine:
  `pending_verification → pending_consent → granted`, with `declined` /
  `withdrawn` / expiry (365-day dev validity) as terminals; append-only
  `history[]` with actor + method per transition. Granting flips the link
  to `active` (viewProgress:true), profile to `active`, sets `grantedAt`
  and `expiresAt`. Withdraw/decline revokes the link and suspends the
  profile. Every transition is one transaction + audit entry.

### Verification & consent today

- **Verification is synthetic and emulator-only:**
  `syntheticVerifyGuardian` is hard-gated by `assertSyntheticEmulatorOnly`
  *forever* (by design, ADR-037). It simulates an external verification
  step, sets `verificationReference:"synthetic-emulator:<id>"`, and moves
  consent to `pending_consent`. It takes **no client "verified" flag**.
- Grant/decline/withdraw use the normal backend gate
  (`assertBackendAccountAccess`) — in cloud these are additionally
  blocked at the Next.js route (`SPARK_DENIED_CALLABLES` includes all five
  guardian/consent operations in **every** mode through that route).
- Effective access = link active **AND** consent granted **AND** unexpired
  **AND** profile active (`computeEffectiveAccess`, rechecked per call in
  onboarding/dashboard/guardian reads — Admin SDK bypasses rules, so the
  callable is the enforcement point).
- Firestore rules additionally gate direct reads: `hasActiveParentLink`
  requires the deterministic link doc **and** a granted, unexpired consent
  doc (rules lines ~74–93). Client writes to roles/links/consents/profiles
  are denied outright; all mutations are callable-only.

### Emulator-only vs blocked-in-cloud today

| Capability | Emulator | Spark (dev:cloud) | Future Blaze staging |
| --- | --- | --- | --- |
| Parent registration + provisioning | ✅ | ✅ (staging members, via Next API) | ✅ (deployed Functions + membership) |
| Create learner profile | ✅ | ❌ route-denied (404) | ⚠️ gate allows, but **real guardian verification does not exist** — launch blocker |
| Synthetic verify | ✅ fixture | ❌ never (hard gate + route deny) | ❌ never |
| Grant/decline/withdraw consent | ✅ | ❌ route-denied | ⚠️ mechanically possible, legally meaningless without real verification |
| Guardian dashboard / onboarding for child | ✅ | ❌ (`getGuardianDashboard` route-denied; onboarding target resolution still server-gated) | ⚠️ same verification blocker |

### What breaks if the parent *UI* is removed (nothing, if done carefully)

- **Must be retained internally:** `parentLinks`/`consents` records, the
  consent state machine, per-call effective-access checks, rules helpers,
  and the provisioning callable's parent branch — child access depends on
  them regardless of UI shape.
- **Removable/hideable UI:** the `/parent` dashboard page, parent-specific
  copy in the eligibility gate and provisioning panel, `/parent` resolver
  branch (would need a redirect target decision), parent onboarding
  learner-picker.
- **Would break:** guardian-managed onboarding/dashboard reads (they call
  `getGuardianDashboard` + consent transitions), and any existing
  guardian-managed profiles would lose their management surface while their
  consent records remain — access correctly stays frozen (fail-closed).

### A–E distinction

- **A. Parent account interface** — signup choice, `/parent` dashboard,
  learner management screens. *Optional presentation.*
- **B. Identity/relationship records** — `users(parent)`, `parentLinks`,
  `studentProfiles(guardian-managed-learner)`, `consents`. *Load-bearing.*
- **C. Child-privacy protections** — no minor Auth accounts, consent state
  machine, per-call rechecks, rules helpers, no child data in client
  payloads beyond render fields. *Non-negotiable, launch-blocking legal.*
- **D. Parent dashboard functionality** — progress views, subscription
  management flags (currently stubs: `manageSubscription:false`).
  *Optional.*
- **E. Future parent email reports** — not implemented anywhere. Assessed
  in §11.

## 6. Onboarding (per step, actual order)

Route `/[locale]/onboarding` → `OnboardingWizard` (5 steps; progress saved
server-side at each **Next** via `saveOnboardingProgress`, completion via
`completeOnboarding`; strict zod schemas + mirrored config lists in
`functions/.../academic-config.ts`).

| Step | Screen | Fields | Required? | Validation / destination |
| --- | --- | --- | --- | --- |
| 0 (context) | Learner picker (parents only) | Guardian learners from `getGuardianDashboard`; no-access learners disabled with "(consent pending)" | Parent-only | Server: own links only |
| 1 | Learning program | School (selected, non-selectable otherwise) + JEE Main/Advanced, NEET UG, Foundation, Dropper shown as **Coming soon** chips | Implicit | Server rejects any `learningProgram ≠ "school"` |
| 2 | Board & class | Board chips (all 4 config boards; non-MVP badged "planned") + grade 1–12 radio grid | Both (defaults CBSE/6) | Board ∈ config list; grade ∈ 1–12 → `studentProfiles.boardId/grade` |
| 3 | Stream | 4 senior-secondary streams **only for Classes 11–12**; otherwise explanatory "not applicable" text (step still consumes a Next click) | Required iff 11–12 at completion | Stream ∈ {science, commerce, humanities, vocational}; forbidden ≤10 → `streamId` |
| 4 | Languages | Interface language (en/hi, single) + content languages (en/hi checkboxes, ≥1 enforced client+server) | Both | → `interfaceLanguage`, `preferredContentLanguages[]`, `contentLanguage = first` |
| 5 | Preferences + Review | 5 learning-preference checkboxes (optional) + summary (board/class/stream/languages) + resolved theme name + content-availability note | Preferences optional | → `learningPreferences[]`; completion sets `onboarding{status:"complete", completedAt}`, `academicYear` (April-start, server-derived) |

Notes: `academicYear` is **never asked** — server-derived at completion.
Defaults (CBSE, Class 6, English) pre-fill everything, so the wizard can be
clicked through in seconds — but it cannot be skipped: `resolveHome` sends
incomplete students here, and `/dashboard` returns
`onboarding-incomplete` until completion. Staff are intercepted at boot
(admin messaging, no wizard); unverified users see verify-first; parents
without learners are bounced to `/parent` ("no learners" dead-end screen).

**JEE/NEET representation:** step 1 shows them as coming-soon chips and the
server hard-rejects any non-`school` program. There is no program record,
batch, or exam-specific config anywhere — documented future direction only
(`DATABASE_SCHEMA.md` §8, roadmap).

## 7. Student dashboard routing & themes

- **Actual dashboard:** `/[locale]/dashboard` → `getPersonalizedDashboard`
  callable returns a discriminated result (`ok` + render fields incl.
  `themeId`, or a named denial: unverified / not-provisioned /
  blocked-account / forbidden / learner-required / consent-required /
  onboarding-incomplete). The client renders the themed dashboard from
  those fields only — never Firestore directly.
- **Theme resolution:** grade → theme is exhaustive and typed
  (`src/themes/grade-theme.ts`, mirrored in Functions):
  1–3 Little Explorers, 4–6 Young Explorers, 7–9 Knowledge Champions,
  10–12 Future Achievers. Server returns `themeId`; client maps to the
  presentation config. Invalid/missing grade must never guess a theme.
- **Public previews are not dashboards:** `/preview` and
  `/preview/class/[grade]` are synthetic, Firebase-free marketing previews
  (ADR-031) with the same four themes. The onboarding completion screen
  links to the **preview** for the chosen grade (plus "dashboard ready"
  copy) — a confusing detour: users reasonably expect to land on *their*
  dashboard. `/profile` (settings) re-resolves theme from the saved grade
  (major grade change re-themes).
- Post-onboarding, `resolveHome` sends completed students to `/dashboard`.

## 8. Contributor & administrative authentication

Same Firebase Auth for everyone; differentiation is entirely server-side
stored role + claims:

- **Contributors:** self-register like anyone (adult gate) → verify email →
  provision as **adult-learner** (default role `student`) → apply at
  `/contributor/application` (display name, bio, qualifications, experience,
  expertise subjects/boards/classes as comma lists, languages, portfolio
  URL, three attestations incl. adult) → `submitContributorApplication` →
  Super Admin approves **with scopes** in Admin → Contributors, which is
  the only moment the role becomes `contributor`
  (`users.role` + claim, `contributorProfiles/{uid}` with scopes;
  provisioned student/parent/staff accounts are refused conversion).
  Login lands on `/contributor` studio. No separate contributor login page.
- **Editors/Reviewers/Admins/Super Admin:** there is **no public staff
  registration**. Identities are created like any Auth user, then promoted
  by trusted server tooling (`admin:bootstrap` locally; cloud bootstrap
  script with ADC) which sets stored role + claim and audits. Staff login
  uses the same `/login` (or `/admin/login` preset) and lands via resolver
  (overview for super/admin, explorer for editor/reviewer).
- **Cloud testers:** membership (`stagingTesters/{uid}`) is orthogonal to
  roles — it only unlocks the backend gate. Granted by CLI or, since
  5J.4, **Users & Access** (Super Admin, adult confirmation, expiry).
  Membership never promotes anyone.

A simplified student signup can therefore coexist safely: keep ONE auth
system and ONE gate; staff/contributor elevation remains exclusively
server-side (bootstrap/approval callables), never signup-time choices.

## 9. Environment capability matrix

| Capability | Emulator (`dev:local`) | Spark (`dev:cloud`, Next API) | Future Blaze |
| --- | --- | --- | --- |
| Email/google auth, verification, reset | ✅ synthetic | ✅ real (approved testers) | ✅ |
| Provisioning (adult/parent) | ✅ | ✅ for staging members via Next transport | ✅ deployed Functions |
| Synthetic guardian verification | ✅ fixture only | ❌ never | ❌ never |
| Guardian consent ops + dashboard | ✅ | ❌ route hard-denied (404) | ⚠️ gate exists; real verification missing = launch blocker |
| Onboarding (adult) | ✅ | ✅ staging members | ✅ |
| Onboarding (guardian learner) | ✅ with consent | ❌ (consent-gated server-side too) | ⚠️ same blocker |
| Personalized dashboard | ✅ | ✅ staging members | ✅ |
| CMS/admin callables | ✅ emulator Functions | ✅ Next API (storage-gated subset denied) | ✅ deployed |
| File upload | ✅ Storage emulator | ❌ Spark (Blaze explanation) | ✅ with bucket+flag |
| Tester grant UI (5J.4) | ✅ (membership mostly vestigial; gate bypassed in emulator) | ✅ Super Admin | ✅ |

Transport is selected by verified capability (`callable-transport.ts`:
emulator callables / Next API / deployed Functions) with **no silent
fallback**; project/mode mixing throws before any network call.

## 10. UX complexity analysis

| # | Problem | Root cause | Simplification direction |
| - | ------- | ---------- | ------------------------ |
| U1 | Eligibility gate *before* the form, on both register **and** login (Google) | Dev-phase age self-declaration (4B.2) fossilized into permanent UX | One account-type question maximum, post-verification, or none for adults; never gate Google on a radio choice |
| U2 | Two-step signup (Auth → provisioning button on `/account`) | Provisioning was a separate phase (4B.3) with its own adult/parent choice echoing the gate | Auto-provision adult-learner on first verified sign-in (server-side, idempotent); keep parent path explicit |
| U3 | "Under 18" dead-end card with paragraphs to read | Honest but hostile copy; no path forward | Single-line guidance + link; ideally not a peer choice at all |
| U4 | 5-step wizard where step 1 is decorative (only School selectable) and step 3 is a no-op for Classes 1–10 yet still consumes a click | Future-proofing shown as present UI | 2 steps max for MVP: Board+Class (+stream if 11–12), Languages folded into defaults; preferences deferred to profile |
| U5 | Onboarding completion → **preview** page instead of own dashboard | Preview existed first (Phase 3); completion screen never wired to `/dashboard` | Land on `/dashboard` |
| U6 | Parent flow is a second product (own dashboard, own onboarding picker, own blocked states) | Consent architecture surfaced raw | Hide parent machinery behind one "Add your child" flow; keep records/gates (see §5) |
| U7 | School-jargon in student paths: "provisioning", "staging", "consent pending", board codes (`cbse_g1` style reflections in summaries) | Internal vocabulary leaked into copy | Plain language; technical state stays in admin surfaces |
| U8 | Errors are generic (`unknown`) for most backend denials; login bounded-4s fallback lands users on `/account` without explanation | Anti-enumeration + emulator latency workarounds | Surface safe server messages (as begun in 5J.4); explain the pause |
| U9 | Remember-me default ON with no explanation; session persistence invisible | Sensible default, unexplained | Keep, label plainly |
| U10 | Age is asked three times (gate, intent, adult attestation for contributors) yet verified zero times | Compliance theatre accumulated per phase | Ask once, verify where it matters server-side, never pretend |

## 11. Future parent email linking (feasibility, not implemented)

Replacing the separate parent *dashboard* with an **optional verified
parent-email connection for progress reports** is feasible without touching
the consent core:

- **Linking:** specialist flow — parent enters email → server sends a
  single-use, expiring (≤24h) signed token to that inbox (custom token or
  Firestore-stored hashed token; never a client-minted flag) → opening the
  link while signed in as the verified guardian binds
  `parentLinks/{...}.reportEmail` (+ `reportEmailVerifiedAt`). Binding to a
  *different* signed-in identity than the consent guardian must be refused.
- **Anti-hijack:** token bound to (learnerId, guardianUid), single-use,
  hashed at rest, rate-limited, audit-logged; linking never changes
  consent status by itself. A report email is a *notification channel*,
  not an identity: it must never authenticate anyone.
- **Consent & revocation:** reports only while effective access holds
  (link active + consent granted/unexpired — the existing predicate);
  withdrawal/decline/expiry immediately stops reports (checked at send
  time, not just link time); guardian can unlink anytime; student (adult
  learner) sees/manages linked emails on their own profile.
- **Report contents (appropriate):** learning minutes/topics covered,
  streaks, quiz attempts/scores summary, next suggested topics. Never:
  precise location, free-text messages, other learners' data, answer keys,
  advertising. Plain-text email, no tracking pixels ideally.
- **Infrastructure:** scheduled sending needs a scheduler — on Spark there
  is none; options are (a) Blaze Cloud Scheduler + Function (future),
  (b) generate-on-login/digest-on-demand now, export later. Sending mail
  also needs a mail provider decision (none exists today).
- **Spark vs Blaze:** link records + token flow work on Spark via the Next
  backend (no Storage/Functions needed); *scheduled* sending effectively
  requires Blaze (or an external cron hitting the trusted API — not
  recommended). All of it stays behind the existing consent gates either way.

## 12. Migration risks for existing accounts

- **Stored roles are sticky:** provisioning is idempotent and never
  converts types. Any signup simplification must preserve
  `users/{uid}.role/accountKind` semantics or explicitly migrate — silently
  re-typing accounts would break resolver routing and consent checks.
- **Guardian-managed learners have no Auth identity** — a "student
  self-register" future for minors would be a *new* identity model, not a
  UI change; existing profiles/consents/links must keep working.
- **Session intent** (`sessionStorage gyani.accountIntent`) is cosmetic
  (preselects provisioning buttons) — safe to remove, but its removal
  changes nothing server-side.
- **Custom claims** mirror stored roles; any role-model change must update
  claims + rules expectations (rules still only trust legacy `admin`
  claim, ADR-034) and the permission mirror tests.
- **Staging membership** interacts with every redesign: removing the
  provisioning wall without keeping the membership gate would let any
  verified Auth identity provision in cloud. Keep `assertBackendAccountAccess`.

## 13. Safe removals / hides / combinations (recommendations only)

**Safely removable UI:** eligibility gate on login (keep at most on
register, ideally post-verification); minor radio card (replace with one
line of guidance); onboarding step 1 (coming-soon programs as a single
"School" label); step 3 for Classes 1–10 (skip, don't show); learning
preferences step (defer to profile settings); preview link on completion
(land on dashboard); parent dashboard *linkage* copy in student flows.

**Must remain:** consent state machine + records, per-call effective-access
checks, rules helpers, provisioning idempotency/type-lock, synthetic-fixture
emulator gate, route hard-deny for guardian ops on Spark, audit logging,
no-minor-Auth-accounts invariant, claim mirroring.

**Combinable:** register+provision (auto-provision adult on first verified
backend contact); onboarding steps 2+3 (class pick drives stream inline);
languages (default from UI locale, editable in profile).

## 14. Security & child-privacy requirements that must remain

1. No Auth accounts for minors; guardian-managed profiles only.
2. Real guardian verification is a **launch blocker** — synthetic fixture
   must never ship or be described as verification/consent.
3. Consent transitions only via server callables; grant requires prior
   verified state; every transition audited; withdrawal effective
   immediately (profile suspended, link revoked).
4. Effective access rechecked per call (Admin SDK bypasses rules).
5. No client-writable roles/claims/consent/links/profiles (rules deny;
   server is sole writer).
6. Adult attestations are declarations, not proof — never present them as
   age verification; Console/provider controls + App Check remain launch work.
7. Anti-enumeration on login/reset; generic credential errors.
8. No child PII beyond display name in profiles; no real student data in
   dev/tests/screenshots; reports (future) minimal + revocable (§11).

## 15. Relevant source files (exact paths)

**Pages:** `src/app/[locale]/(auth)/register|login|forgot-password|verify-email|account|onboarding|dashboard|parent/page.tsx`,
`(auth)/contributor/**`, `(public)/become-a-contributor/page.tsx`,
`admin/login/page.tsx`, `(dashboard)/preview/**`.

**Components:** `src/components/auth/{auth-provider,auth-ui,register-form,login-form,forgot-form,verify-view,eligibility-gate,account-view,account-provisioning,cloud-account-hub,parent-dashboard}.tsx`,
`src/components/onboarding/onboarding-wizard.tsx`,
`src/components/dashboard/{personalized-dashboard,profile-settings}.tsx`,
`src/components/cms/contributor-views.tsx`.

**Client services/resolvers:** `src/services/auth/{auth-service,auth-errors,auth-state,index}.ts`,
`src/services/accounts/{account-service,onboarding-service,dashboard-service,home-service,admin-service}.ts`,
`src/lib/auth/resolve-home.ts`, `src/lib/firebase/{capabilities,client,config,callable-transport,emulators}.ts`,
`src/config/{onboarding,boards,grades,mvp,languages}.ts`, `src/themes/{grade-theme,learning-themes}.ts`.

**Backend:** `functions/src/modules/accounts/{provisioning,state-machine,onboarding,dashboard,academic-config}.ts`,
`functions/src/modules/admin/{admin,permissions,testers}.ts`,
`functions/src/modules/cms/{shared,contributors}.ts`,
`functions/src/config/env.ts`, `functions/src/middleware/auth.ts`,
`functions/src/index.ts`, `src/server/backend-{guard,handlers}.ts`,
`src/app/api/backend/[callable]/route.ts`, `firestore.rules`.

**Tests:** `tests/config/{resolve-home,cloud-spark,cloud-env,consent-state-machine,onboarding-config,auth-errors,spark-backend,admin-permissions}.test.ts`,
`tests/firebase/{auth,provisioning,onboarding,dashboard,consent.rules,admin,cms,curriculum,firestore.rules,functions}.integration.test.ts` (+ rules files),
browser drives `scripts/{auth-check,onboarding-check,dashboard-check,parent-check}.mjs`.

**Load-bearing shared dependencies:** `resolveHome` (single routing truth),
`assertBackendAccountAccess` (single backend gate), consent state machine
(`state-machine.ts` + transitionConsent), academic-config parity lists,
`permissionsForRoleLocal` mirror (parity-tested), rules consent helpers.

## 16. Screens (description; screenshots referenced)

- `/register` — eligibility cards → locked form (name/email/password/
  confirm/remember) → Google. Emulator notice banner on top.
- `/verify-email` — account email, resend (60s cooldown), "I've verified".
- `/account` — profile summary; then one of: provisioning type-choice,
  awaiting-membership panel, unavailable+Retry, blocked panel, staff panel
  (→ admin workspace), provisioned panel (→ onboarding/dashboard/parent).
- `/onboarding` — 5-step wizard (program → board/class → stream →
  languages → preferences+review) → completion summary + theme preview link.
- `/dashboard` — themed personal dashboard from server fields only.
- `/parent` — learner list with consent status badges, add-learner form,
  synthetic-verify (emulator, labelled), grant/decline/withdraw actions.
- `/preview/class/[grade]` — synthetic public previews (not accounts).

## 17. Open questions for the owner

1. Should adult self-provisioning become automatic on first verified
   sign-in (removing the `/account` button step), with parent accounts
   still explicit?
2. Is the eligibility gate removed entirely, or kept once (register only)?
3. Should onboarding collapse to 2 steps (Board/Class/Stream + Languages
   defaulted) with preferences deferred to profile?
4. Should completion land directly on `/dashboard` (recommended) and the
   preview link be removed from that screen?
5. Parent experience: hide the dashboard behind a minimal "children &
   consent" section while keeping records/gates — acceptable?
6. Future parent email reports: desired contents/frequency, and is Blaze
   (scheduler) acceptable then, or generate-on-demand only?
7. Real guardian verification method (document/OTP/in-person partner) —
   remains the legal launch blocker regardless of UI simplification.
8. Any account-type migration needed for testers provisioned during
   development (student vs parent), or are they disposable dev fixtures?
