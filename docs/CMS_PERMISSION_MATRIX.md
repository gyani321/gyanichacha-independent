# CMS Permission Matrix (Phase 5)

## Phase 10 · Learning analytics and family reports

Existing publishing and moderation grants do not confer reporting administration. Only Super Admin can inspect aggregate samples and simulated operations. Confirmed local announcements require a board and grade. No administrative learner export, report access or Tutor conversation access is granted. See [report permissions](REPORT_SECURITY_AND_PRIVACY.md).

## Phase 8.3 · Current publication authority

The [direct publishing policy](DIRECT_PUBLISHING_POLICY.md) supersedes earlier publication and self-review rules. All calls require the verified active identity and staging access where applicable. No role receives new financial privileges.

| Operation | Super Admin | Editor | Approved contributor | Other accounts |
| --- | --- | --- | --- | --- |
| Edit, draft, restore history | All eligible content | Existing writing rights | Own and in scope | No |
| Publish, update, republish, withdraw a publication | Yes, after resolving any hold | Explicit grant | Explicit grant, own and in scope | No |
| Grant, revoke, change contributor scopes, suspend | Yes | No | No | No |
| Review a submission | Existing review controls | No | No | Designated reviewers within the queue |
| Read reports, decide, release holds | Yes | No | No | No |
| Report delivered material | Requires separate eligible learner access | Same | Same | Eligible authenticated learners only |

Revoking publication leaves drafting rights intact. Published ownership survives an administrative edit. See [moderation](CONTENT_MODERATION_GUIDE.md) and [lifecycle](CMS_CONTENT_LIFECYCLE.md).

## Earlier role matrix

Enforced server-side on every callable (stored role + status + scopes re-read per request).
Navigation filtering mirrors this matrix for UX only.

| Capability | Super Admin | Admin | Editor | Reviewer | Contributor (approved, in scope) | Student/Parent |
| ---------- | :-: | :-: | :-: | :-: | :-: | :-: |
| Admin overview / user directory / audit | ✓ | ✓ | — | — | — | — |
| Structure CRUD (boards…curriculum, chapters, topics) | ✓ | read | ✓ write | read | read (structure lists) | — |
| Create/edit own drafts (video/note/lesson/resource/question/set) | ✓ any | — | ✓ any | — | ✓ scoped, own only | — |
| Upload files (pending/, verified finalize) | ✓ | — | ✓ | — | ✓ scoped | — |
| Submit for review | ✓ | — | ✓ | — | ✓ own | — |
| Review queue / start / decide | ✓ (not own) | — | — | ✓ (not own) | — | — |
| Publish / unpublish | ✓ | — | — | — | — | — |
| Contributor applications approve/scope/suspend | ✓ | — | — | — | — | — |
| Bulk import (content in scope) | ✓ | — | ✓ | — | ✓ scoped | — |
| Bulk import (chapters/topics structure) | ✓ | — | ✓ | — | — | — |
| Answer-key visibility (preview) | ✓ | — | ✓ | ✓ queue items | own only | never |
| Notifications (own) | ✓ | ✓ | ✓ | ✓ | ✓ | — (existing surfaces only) |

Notes: `content.publish` permission exists only on super-admin (all-permissions role).
Suspended accounts (`accountStatus != active`, incl. suspended contributors) fail every
callable check regardless of token age. Only a verified active Super Admin can self-review under the [audited exception](CMS_CONTENT_LIFECYCLE.md).
