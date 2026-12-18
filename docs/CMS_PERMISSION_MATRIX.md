# CMS Permission Matrix (Phase 5)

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
