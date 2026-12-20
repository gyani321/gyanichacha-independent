# Contributor Architecture (Phase 5I foundation)

## Phase 8.3 · Contributor publishing

Approval and scope continue to gate participation. An optional `directPublishing` boolean on the approved contributor profile controls direct publication and removal of that contributor's eligible work. Only Super Admin changes grants. The server checks the stored user and profile in write transactions. Contributors receive no administrative permissions, application directory or moderation inbox. See the [current policy](DIRECT_PUBLISHING_POLICY.md).

## Model decision (ADR-035 pattern)

Contributor is a **dedicated role** (`users.role = "contributor"`, `accountKind = "contributor"`,
claim `role=contributor`), not an admin.access permission. This keeps students/parents untouched
and gives contributors zero admin surface. Approval converts **only unprovisioned** verified
accounts; student/parent/staff identities are refused with a conflict (use a separate account) —
the same safeguard philosophy as admin bootstrap.

## Lifecycle

Application (`contributorApplications/{uid}`, one active per user):
`pending → under_review → approved/rejected`; `approved → suspended → approved`.
Fields: display name, verified email (from Auth), biography, qualifications, experience,
subjects/boards/classes/languages, optional portfolio URL, three acknowledgements
(guidelines, copyright, adult self-attestation — explicitly not verified identity).

Approval (super-admin only, callable `reviewContributorApplication`):
requires ≥1 scope `{boardId, grade|null, subjectId|null, curriculumId|null}`; writes profile
(`contributorProfiles/{uid}`), sets user role/kind/status + custom claim, audit + notification.

Suspension sets `users.accountStatus=suspended` + profile/application status — every content
callable rechecks active status per request, so stale sessions lose mutation access immediately.
Existing content is preserved. Reactivation restores `active`/`approved`.

## Scope enforcement

`assertCanAuthorInCurriculum` (server): editors/super-admins bypass; contributors need an
approved profile whose scope matches the target curriculum (board + optional grade/subject/
curriculum; chapter subject used as hint for multi-subject curricula). Checked on create,
submit-adjacent writes, uploads (intent) and imports — never client-side only.

## Routes

Public: `/become-a-contributor`. Authenticated: `/contributor/application`.
Workspace (approved only, guarded): `/contributor`, `/videos`, `/notes`, `/questions`,
`/submissions`, `/profile`. Admin: `/admin/contributors` (list/approve/reject/request-info/
scopes/suspend/reactivate). Resolver: approved contributor → `/contributor`.
