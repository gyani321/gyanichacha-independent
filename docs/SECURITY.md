# Security and Child Privacy

Phase 12 · Apply the [mobile security model](MOBILE_SECURITY_MODEL.md) and separate [distribution gates](MOBILE_RELEASE_CHECKLIST.md). No native release approval.

## Phase 11 · Production readiness

See [release review](PRODUCTION_SECURITY_AUDIT.md) and [privacy operations](PRIVACY_AND_COMPLIANCE_REQUIREMENTS.md). No public access for minors, external report sharing or live integrations. Current account downloads are limited, and review requests require a verified active account. See [Phase 11](PHASE_11_REPORT.md).

## Phase 10 · Learning analytics and family reports

[Report authorization](REPORT_SECURITY_AND_PRIVACY.md) applies on every retrieval. Signed-in adult owners only in hosted mode. Guardian simulations require a separately verified synthetic fixture and isolated environment. No public jobs, public report directory or external mail. Direct-client production Firestore access stays denied.

## Phase 9.1 · Curriculum tutor

[Tutor controls](AI_TUTOR_SECURITY_MODEL.md) require isolated adult demo use, live source authorization on every reply and history read, no open attempts, private per-account storage and server-enforced limits. No hosted provider activation.

## Phase 8.3 · Educational publishing boundary

The [direct publication policy](DIRECT_PUBLISHING_POLICY.md) overrides old review gates. Next checks authentication and cloud staging membership before calling the same server handlers. Verified email, active stored user, current contributor approval, original owner, academic assignment and the explicit publication grant are enforced server-side. The transaction rechecks mutable role, grant and academic data. No direct client access to Firestore was added.

Students use entitlement-checked projections. Working copies, keys, report records, moderation events and audit fields remain server-side. The editor reads private answers only through an authorized detail call. A student report is tied to a legitimately delivered version, deduplicated per account and limited to five accepted reports per rolling hour. The list omits reporter identity. Never copy personal details into correction requests.

Removing another author's work as Super Admin sets a hold. Only Super Admin can clear it with a reason. Clearing it does not publish. Withdrawing a question prevents new delivery through dependent assessments. Preserve historical attempts, publication snapshots, private keys and audit logs. No AI retrieval service or new upload route was enabled.

## Phase 8.2 · Local payment infrastructure

[Payment security](PAYMENT_SECURITY_MODEL.md) defines the mock boundary, actor checks, signed event handling and retry behavior. The backend never accepts a client-supplied payment outcome. No public webhook listener or real provider configuration exists.

## Phase 8.1 · Membership and entitlements

See [entitlement security](ENTITLEMENT_SECURITY_MODEL.md). All three new operations are private and use existing account and staging checks. The deny-all client policy is unchanged. Simulation is restricted to the synthetic project with loopback Firestore. No client activation path exists.

## Phase 7.3 · review authorization

[CMS lifecycle](CMS_CONTENT_LIFECYCLE.md) supersedes earlier blanket prohibitions for Super Admin alone. Backend account access, verified email, active user and stored Super Admin role are checked on each call. Submission, review, approval and publishing are distinct operations. Self-approval needs qualityConfirmed equal to true and a nonblank reason. The audit includes selfReviewOverride, actorUid, revisionId, reason and createdAt from the server. Existing authors are recognized by contributorUid. Subsequent editors are tracked privately as well. Other reviewers cannot approve their own revisions. Author scope is checked again on edits, restoration, withdrawal and submission. Approval never grants publish permission.

Revision writes compare Firestore versions inside transactions. Historical question keys are copied only by the service. Untrusted inputs cannot set workflow status or reviewer identity. Unexpected API failures return an opaque reference. Never attach a key, request body, token or private learner details to a support ticket.


**Phase 6.1 note (2026-12-16, B1 closed):** the hosted Spark project runs
intentional deny-all Firestore rules (`firestore.hosted.rules`, owner-verified
in Console). Compatibility was proven, not assumed: no hosted workflow uses
direct client Firestore access (the only direct-access foundation services
were dead code and were removed; the diagnostics probe 404s in production),
and the learning/provisioning/onboarding/dashboard suites pass 35/35 in an
isolated emulator configured with deny-all rules, alongside a permanent
client-denial rules suite. The permissive repository `firestore.rules`
remains the local/emulator ruleset only and carries a warning header;
deploying it to the hosted project would be a security regression.

**Phase 6 note (2026-12-15):** student learning handlers re-authorize every request
(backend gate, verified/active/provisioned, guardian consent, completed onboarding,
full academic parent chain) and serve content only from still-published revisions;
drafts, review metadata, contributor identity, ownership declarations, and question
answer keys are never projected to students. Progress/bookmark/state collections are
deny-by-default in rules (callable-only writes, deterministic per-learner ids).
Uploaded-file URLs are short-lived signed URLs minted only after eligibility checks
in the emulator; Spark returns an honest unavailable state instead of links.

**Phase 5J.5 note (2026-12-15):** signup adult confirmation is a single recorded
self-declaration required server-side for new provisioning (`adultConfirmed` on the users
document); it is not age/identity proof and does not stop direct Auth API sign-ups — such
identities remain unprovisioned until staging membership + trusted provisioning, which is
the intended fail-closed posture. Auto-provisioning is idempotent, type-locked, and
claim-converging to the stored role; contributor-purpose accounts are excluded so approval
can still run. Onboarding associations are re-validated server-side against the Firestore
catalogue on every write. See `docs/SIMPLIFIED_AUTH_ARCHITECTURE.md`.

**Status:** Security architecture and requirements. Phase 2 implements deny-by-default Firestore and
Storage rules, an Admin SDK boundary, emulator safety guards and emulator-backed rules tests. No live
Firebase project, deployed rule set, production function or production environment exists yet. This
document defines design constraints for later phases and lists unresolved legal questions that require
professional review.

## 1. Security principles

1. **Deny by default.** No collection, storage path or function is open unless explicitly justified.
2. **Server authority.** Scores, XP, coins, badges, roles, consent, entitlements, payments and content
   publication are decided by trusted backend code.
3. **Least privilege.** Users, parents, teachers, reviewers and admins receive only the access their
   role and relationship require.
4. **Data minimisation.** Collect only what the learning experience and legal obligations require.
5. **Defence in depth.** Authentication, App Check, rules, backend validation, rate limiting, audit
   logs and monitoring are layered.
6. **No security through obscurity.** Hiding a client route does not protect data.
7. **Assume compromise.** Design so one leaked client key or misconfigured rule cannot grant broad
   authority.
8. **Child safety first.** Privacy, moderation and age-appropriate defaults override growth metrics.

## 2. Trust boundaries

| Boundary                 | Trusted?    | Notes                                                      |
| ------------------------ | ----------- | ---------------------------------------------------------- |
| Browser client           | No          | Can be modified, replayed or automated                     |
| Firebase client SDK      | No          | Only rules-protected operations                            |
| Cloud Functions / server | Yes         | Validates identity, roles, input and business rules        |
| Firebase Admin SDK       | Yes         | Never shipped to the client                                |
| Firestore/Storage rules  | Yes         | Enforce data access, but not complex business transactions |
| Payment provider webhook | Conditional | Trust only after signature and replay checks               |
| AI provider response     | No          | Must be moderated and treated as untrusted content         |
| External video embed     | No          | Third-party content and tracking risk                      |

## 3. Threat model

| Threat                              | Impact                                | Primary controls                                                    |
| ----------------------------------- | ------------------------------------- | ------------------------------------------------------------------- |
| Answer-key leakage                  | Cheating, invalid assessment evidence | Separate `questionKeys`, no client reads, server scoring            |
| Client-forged XP/coins/badges       | Economy corruption                    | Server-only ledgers, rules deny writes, idempotency                 |
| Role escalation                     | Admin access, data breach             | Custom claims set server-side, re-check in functions, audit         |
| IDOR / cross-student access         | Exposure of a minor's data            | Ownership and relationship checks in rules and backend              |
| Parent-link abuse                   | Unauthorized access to a child        | Verified invitation, consent, rate limits, revocation               |
| Consent bypass                      | Legal and safety breach               | Server-enforced consent state, versioned records                    |
| Payment spoofing / replay           | Revenue loss, false entitlements      | Signature verification, idempotency, server-side plan lookup        |
| Entitlement tampering               | Premium bypass                        | Server-issued entitlements; client only displays                    |
| Brute force / credential stuffing   | Account takeover                      | Rate limiting, strong auth, monitoring, optional MFA for staff      |
| Content scraping / media piracy     | Legal exposure                        | Authorized embeds, signed URLs where needed, terms, monitoring      |
| Malicious uploads                   | Malware, unsafe content               | Quarantine, type/size checks, malware scanning, review              |
| Prompt injection / unsafe AI output | Harm to minors, misinformation        | Safety filters, allow-lists, moderation, no tools with side effects |
| Admin/insider abuse                 | Broad compromise                      | Least privilege, audit logs, separation of duties, alerting         |
| Denial of service / cost abuse      | Outage, bill shock                    | App Check, quotas, rate limits, budget alerts, abuse monitoring     |

## 4. Authentication

Status (Phase 4B.2, 2026-12-11): Firebase Authentication is implemented emulator-first with
email/password + Google sign-in, email verification, password reset, logout and SDK-managed
session persistence (`docs/AUTHENTICATION.md`). **Cloud account creation is disabled through
the application** until the owner explicitly approves cloud testing; credential operations
refuse outside emulator mode in the client service layer. Registration assigns no roles or
claims and creates no Firestore profile. Adult eligibility in this phase is a self-declared
gate for synthetic test accounts only — not verified proof of age.

**Important limitation:** client-side restrictions (including the eligibility gate and
cloud-mode refusal) cannot prevent direct Firebase Auth API sign-ups if email/Google providers
are enabled on the live project. Public launch requires additional reviewed controls:
provider restriction/allow-listing, App Check enforcement, server-side provisioning and
monitoring. Do not expose public sign-up until those are decided.

Provisioning and consent (Phase 4B.3, emulator-only): account provisioning is server-side via
callable functions (Admin SDK; verified email required; strict input schemas; idempotent by
UID/idempotency key; role claims set only by the server for `student`/`parent`). Guardian-managed
learner profiles, `parentLinks` and `consents` are created atomically by the server with the
consent state machine in `docs/PARENTAL_CONSENT.md`. The synthetic guardian-verification fixture
is backend-gated to the demo emulator, accepts no client “verified” flag, and must never be
deployed or represented as real verification or legal consent. `hasActiveParentLink` rules now
require granted, unexpired consent in addition to an active link. Production still requires:
reviewed guardian verification, session revocation on withdrawal/disablement, cached-data
purging, deletion/retention workflows — none of which synthetic testing satisfies.

Academic onboarding (Phase 4B.4): profile academic fields are writable only through
server callables that recheck identity, verified email, provisioning, guardian link and
consent validity on every operation. Strict allowlists reject invalid boards/grades/
streams/languages and any privilege/economy field injection. Grade-based theme resolution
is presentation-only and never an eligibility signal. Emulator-only in this phase.

Personalized dashboards (Phase 4B.5): dashboard data is served only by
`getPersonalizedDashboard`, which rechecks authenticated identity, verified email,
provisioned active account, ownership/link and granted-unexpired consent on every call
(including focus refetches). The client never reads learner documents directly for the
dashboard; switching learners clears prior state. Revocation is detection-on-refetch —
already-viewed data cannot be recalled, and production still needs token revocation and
cache-purge design (KNOWN_ISSUES #33).

Phase 4B.6 audit (2026-12-11, `docs/SECURITY_AUDIT.md`): no critical/high defects in the
implemented emulator system. Fixed: security headers (env-aware CSP incl. Google sign-in
allowances, nosniff, Referrer-Policy, X-Frame-Options DENY, Permissions-Policy, HSTS in
production) and removal of client self-create rules for `users`/`studentProfiles`
(server provisioning only). Accepted/documented: registration email enumeration
(Firebase-inherent), display-only read inconsistency in `getGuardianDashboard`, dev-tree
audit findings via `firebase-tools` (production audits clean). Production remains blocked
on deployment approvals, real guardian verification, App Check, ADC credentials, and
session-revocation/cache/deletion design.

Administrative access (Phase 5A, emulator-only): roles `super-admin`/`admin`/`editor`/
`reviewer` extend the existing role identifiers; permissions are evaluated server-side
from the stored `users` role on every callable (verified email + active account required;
client claims never trusted alone). Privileges are granted only by the guarded bootstrap
script (demo project only, verified synthetic identity, audited) — student/parent
registration can never self-grant them, and no public admin signup exists. The user
directory returns minimal fields (no emails/tokens/evidence). Production provisioning
requires ADC-backed deployment approvals (see `docs/ADMIN_ARCHITECTURE.md`).

Curriculum writes (Phase 5B): boards/streams/subjects/grade-configs/curricula mutate only
through callables requiring verified email, active account and `content.write`
(super-admin/editor); reads require `content.read`. Slug IDs are immutable, creation is
transactional create-if-absent, archives are dependency-guarded, and every mutation is
audited. New collections (`gradeConfigs`, `streams`) sit behind the default-deny wildcard;
draft/private records are never client-readable. No hard deletes exist.

Still planned / required:

- Approved methods only; the exact mix (email/password, phone OTP, parent-managed accounts) requires
  owner and legal approval.
- Email/phone verification before sensitive actions.
- Secure password reset and session revocation.
- Optional MFA for teachers, reviewers and administrators.
- Account status (active, suspended, deletion-pending) enforced server-side.
- No anonymous accounts with permanent data unless explicitly designed and approved.

Child-specific:

- Age gate before collecting personal data where required.
- Parent/guardian consent before activating a minor's full account, subject to legal advice.
- Parent-controlled purchase and privacy settings.
- No public profile by default.
- No direct messaging between students in the first release.

## 5. Authorization

- Roles: `student`, `parent`, `teacher`, `reviewer`, `admin`.
- Coarse role and account status may live in Firebase custom claims.
- Relationships (parent link, teacher assignment, school membership) live in Firestore and are checked
  by rules and backend code.
- Privileged functions re-fetch authorization data; they never trust a role claim alone when a
  relationship or resource state also matters.
- Admin actions require explicit permission scopes where practical (content, users, finance, support).
- Clients may hide unavailable actions, but hiding is not authorization.
- Role changes and grants are audited.

## 6. Firestore rules approach

Phase 2 rules are implemented in `firestore.rules` and tested against the emulator. They are not
deployed. Requirements and current policy:

- Default deny for all collections.
- Public read only for explicitly published curriculum/settings documents.
- User documents readable only by the user, linked parent, assigned teacher where permitted, or admin.
- Ledgers (`xpEvents`, `coinTransactions`, `rewardRedemptions`, `subscriptions`, `entitlements`,
  `auditLogs`, `consents`) are not client-writable.
- `questionKeys` are never client-readable.
- `users.role`, ownership fields, counters and status fields cannot be changed by the client.
- Validate field types, allowed keys and state transitions on any client-writable document.
- Deny list queries that could expose another user's data.
- Use custom claims/relationship lookups carefully; avoid rules that require unbounded queries.
- Keep rules readable and covered by emulator tests for allow and deny cases.

## 7. Cloud Storage rules approach

Phase 2 rules are implemented in `storage.rules` and tested against the emulator. They are not
deployed. Current policy:

- Public curriculum assets are readable without authentication and never client-writable.
- Drafts are admin-readable; premium assets are denied to every client.
- Student files are readable only by the owning student or an admin, and never client-writable.
- Storage rules cannot read Firestore, so parent/teacher access requires future server-generated
  signed URLs after an authorization check.

Future requirements when uploads are enabled:

- User uploads go to a quarantine path and are not publicly readable before review.
- Restrict content types, size and path patterns.
- Never trust file extensions; validate content and scan for malware.
- Signed URLs for private downloads, with short lifetimes.
- No directory listing.
- Delete orphaned assets through controlled jobs.

## 8. Assessment integrity

- Answer keys, rubrics and correct-option mappings live in `questionKeys`, separated from question
  content.
- Clients receive only the question payload needed to render an attempt.
- Scoring, time checks and attempt limits are server-side.
- Attempt submission requires authentication, an active attempt record and an idempotency key.
- Late, duplicate or tampered submissions are rejected or reconciled deterministically.
- Explanations are released only after submission or according to quiz policy.
- Randomisation and question pools must be reproducible enough for audit without exposing keys.
- Detect abnormal timing/answer patterns; do not automatically punish without review.
- Practice scores and exam scores are labelled distinctly.

## 9. XP, coins, badges and leaderboards

- Ledgers are append-only. Corrections use reversal events, not silent edits.
- Every award uses an idempotency key derived from the triggering event.
- Award rules live in backend configuration/code, not client payloads.
- Coins have no cash value, are non-transferable and non-withdrawable.
- Repeated easy assessments have caps/diminishing returns.
- Watching a third-party video does not directly award points; verified learning actions do.
- Phase 7.1 rankings require an authenticated eligible adult learner and exact server-resolved board, class and stream. Public and global queries, guardian-managed participation and Classes 1 through 3 are disabled. Opted-in entries use rank-based labels. See [reward security](REWARDS_SECURITY_MODEL.md).
- Admin assessment listings require stored content.read permission. Review and publication use separate role checks. Students cannot read private question keys directly. Hosted Firestore rules deny client reads and writes. The [local matrix](PHASE_07_TEST_MATRIX.md) records the scope of verification.
- Participation is age-appropriate and can be disabled by a parent.
- Reward and entitlement changes are auditable and reconciled.

## 10. Payments

- Razorpay integration is planned only in Phase 8 after approval.
- Create orders/subscriptions server-side with server-owned prices and plan IDs.
- Verify webhook signatures and reject replayed events.
- Treat webhook payloads as untrusted until verified.
- Store provider IDs and status, never card data or secrets.
- Reconcile entitlements from verified events; do not trust client "payment success" callbacks.
- Parent/guardian consent for purchases involving minors.
- Provide refund, cancellation and chargeback handling.
- Keep payment secrets in a secret manager/environment, never in Firestore or the client.

## 11. AI safety

- Gemini or another provider is not connected in Phase 1.
- AI responses are untrusted content and must pass safety/moderation checks.
- Never send unnecessary PII, credentials, answer keys or private student records to a provider.
- Use age-appropriate system instructions and topic boundaries.
- Prevent prompt injection from student text, retrieved content and tool outputs.
- Do not give the model permission to perform privileged actions directly.
- Log prompts/responses only with redaction and retention limits.
- Rate-limit and entitlement-gate AI usage.
- Human review is mandatory before AI-generated educational content is published.
- Provide a clear way to report unsafe or wrong answers.

## 12. Secrets and environment

- `.env.local` is ignored; only `.env.example` with empty placeholders is committed.
- Server secrets must never use the `NEXT_PUBLIC_` prefix.
- Firebase Admin credentials, Gemini keys and Razorpay secrets belong in a managed secret store in
  deployed environments.
- Rotate secrets after exposure; assume any leaked key is compromised.
- Do not log tokens, cookies, private keys, full payment payloads or student PII.
- CI and preview environments must use separate, least-privilege credentials.

## 13. Rate limiting and abuse prevention

- Authentication attempts and password resets.
- Parent-link invitations and consent actions.
- Attempt submission and reward claims.
- AI tutor requests.
- Payment and webhook endpoints.
- Content search and export endpoints.
- Admin bulk operations.
- Use App Check attestation plus per-user/IP quotas where appropriate. Avoid collecting more data
  than needed for abuse prevention.

## 14. Audit logging

Audit events should include actor, action, target, timestamp, request/correlation ID and a
before/after summary or hash. Never store unnecessary sensitive payloads.

Required audit areas:

- Role and permission changes.
- Consent grant, withdrawal and verification.
- Content approval, publication, archival and deletion.
- Assessment key changes.
- XP/coin adjustments and reversals.
- Reward redemptions and entitlement grants.
- Subscription/payment state changes.
- Admin data exports and deletions.
- Security-sensitive configuration changes.

Audit logs are append-only and accessible only to authorized administrators through controlled
interfaces.

## 15. Data retention and deletion

- Define retention per data class before launch: account data, learning evidence, assessment attempts,
  consent records, payment records, audit logs, support messages and AI logs.
- Support account deletion with a clear timeline and confirmation.
- Distinguish immediate access removal from legally required retention (for example, financial
  records).
- Delete or anonymise linked student data when a parent relationship ends, subject to legal duties.
- Backups must follow the same retention and deletion policy.
- Do not promise deletion timelines until implemented and tested.

## 16. Moderation and child safety

- No open student chat or user-generated public profiles in the first release.
- Review any future UGC before enabling it.
- Provide reporting and blocking mechanisms before social features.
- Train moderators on child-safety escalation.
- Maintain an incident response path for harmful content or contact.
- Do not use behavioural advertising directed at children.
- Avoid dark patterns, manipulative streaks and purchase pressure.

## 17. Incident response

1. Contain access or disable the affected feature.
2. Preserve evidence and audit logs.
3. Assess affected users, especially minors, and legal notification duties.
4. Rotate compromised credentials.
5. Notify the owner and required authorities/affected parties as advised by counsel.
6. Fix the root cause and add regression tests.
7. Record a post-incident review with owners and deadlines.

## 18. Unresolved legal and privacy questions

These are **launch blockers** and require qualified Indian legal/privacy review. This list is not legal
advice and does not claim compliance with any law.

- Which provisions of India's Digital Personal Data Protection Act and applicable rules govern the
  platform, and what consents/notices are required.
- The acceptable method of verifiable parental consent for different age bands.
- Whether teachers/schools act as data fiduciaries or processors, and what contracts are required.
- Lawful basis and retention periods for assessment, progress, payment and audit data.
- Children's ability to consent to AI processing, leaderboards or public display names.
- Cross-border data transfer and AI provider processing terms.
- Grievance officer, data protection contact and response timelines.
- Age assurance approach that does not collect excessive identity data.
- Refund/cancellation rules and who may enter into paid subscriptions for minors.
- Accessibility obligations and language-access requirements.
- School/institution data-sharing agreements for future phases.
- Rules for using third-party video embeds and tracking technologies with minors.
- Whether analytics/advertising cookies can be used at all, and how consent is obtained.

Do not launch publicly until these are resolved and documented with the owner's approval.

## 20. Phase 5J — real Spark auth posture (2026-12-13)

Real Firebase Auth is enabled for owner-approved adult testers on the Spark project; synthetic
guardian verification remains emulator-only and can never run in cloud. Client capability flags
are UX signals, not controls: backend authorization (stored role + `stagingTesters/{uid}`
membership for the future staging deploy, re-read per call) and Firestore rules stay authoritative.
No role is ever inferred from email or client state; a verified Auth identity without deployed
Functions is parked at the restricted account hub, not provisioned. Remote rules/indexes are not
deployed; the unauthenticated probe is permission-denied, and rules deployment requires an exact
diff + owner approval (never test mode). See `docs/FIREBASE_SPARK_INTEGRATION.md` and
`docs/SPARK_TO_BLAZE_UPGRADE.md`.

## 21. Phase 5J.1 — trusted Next.js Spark backend posture (2026-12-13)

`/api/backend/<callable>` is a localhost controlled-testing backend, not a public API: ID tokens are verified with Admin SDK (project-pinned, emulator variables rejected in cloud), bodies are bounded (1 MB, per-client rate limit), responses are `private, no-store`, storage-dependent callables are denied on Spark, and unknown callables 404. Admin SDK bypasses Firestore rules, so handlers re-read stored role/status, `stagingTesters/{uid}` membership (cloud), contributor scopes and ownership on every call — client-supplied uid/role/status are never trusted, and there is no generic Firestore endpoint. Credentials are ADC-only (never `NEXT_PUBLIC_*`, never committed); see `docs/CLOUD_ADMIN_SDK_SETUP.md`. The privileged backend must never be publicly hosted; Blaze deployment replaces this transport with deployed Functions over identical handlers.

## 19. Security launch checklist

- [ ] Threat model reviewed and accepted.
- [ ] Firestore and Storage rules tested for allow and deny cases.
- [ ] Admin credentials isolated and rotated.
- [ ] App Check enforced where appropriate.
- [ ] Rate limits and quotas configured.
- [ ] Answer keys inaccessible from clients.
- [ ] Ledger/entitlement operations idempotent and reconciled.
- [ ] Payment webhook verification tested.
- [ ] Consent and deletion flows tested end to end.
- [ ] Audit logging enabled for privileged actions.
- [ ] Dependency and secret scans clean.
- [ ] Incident response contacts and runbook ready.
- [ ] Legal/privacy review completed and approved.
