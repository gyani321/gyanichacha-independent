# CMS content lifecycle · Phase 7.3

These rules apply to lessons, videos, notes, resources, questions and question sets. Assessments retain their separate Super Admin publication checks. They do not have a CMS review state. Their question references still require eligible revisions.

## Working with revisions

Find a title in Content Studio, Question Bank or Contributor Studio. Use the status filter, then the row menu. Review & Publish also exposes drafts, changes, approved and published content. Preview is available to authorized readers. A menu never grants permission.

| Status | Available work |
| --- | --- |
| Draft | Edit, duplicate, submit or archive |
| Submitted | Withdraw and edit, archive or start authorized review |
| Under review | Assigned reviewer or Super Admin decides. Authorized authors can withdraw |
| Changes requested | Edit and save a draft, resubmit or archive |
| Rejected | Archive or use the existing revision API for a correction |
| Approved | Publish or create a draft revision |
| Published | Create a draft revision or unpublish with a reason |
| Unpublished | Create a draft revision or archive |
| Archived | Restore as draft or duplicate |

The author needs current contributor approval and matching board, class, curriculum and subject scope. Staff with content write access may also manage revisions. Server checks cover the source and destination context. A withdrawal changes the pending revision back to draft and clears the assignment and review fields. Submitting it again starts a new review cycle. An edit clears previous decisions. Existing audit entries remain.

Restoration and revision creation allocate a new numbered draft in the same content family. For example, filter **Archived**, find **Understanding Fractions**, choose **Restore as draft**, confirm and save the edits. The archived r1 is retained. A second open fork from the same source is refused. Duplicate creates a separate identity. Change a copied question's statement before saving if an active match exists. Archive never deletes the underlying document. Unpublish before archiving a published item.

## Review and publication

1. Submit an eligible draft. In Review & Publish, select **Start review**.
2. Preview the assigned revision. Check the academic context, accuracy, rights, attachments and suitability. Return it for changes, reject it or approve it.
3. Only a verified, active Super Admin with required staging access may review their own work. Confirm quality and provide a nonblank reason before self-approval. The audit log contains the actor UID, revision ID, reason, selfReviewOverride and server-created timestamp. This is a self-review. Reviewer, editor and contributor accounts have no exception.
4. Open **Approved**, inspect the preflight and explicitly confirm publication. A new approval never publishes automatically. A stale decision cannot override a concurrent withdrawal. Publication replaces the current projection and retires the older published revision. Attempts and prior learning references retain their original IDs.

Question answer data stays in the separate restricted key collection. Draft revision copying happens server-side. Public previews, lists, audit events and student delivery must never include private keys. The authorized editing service can hydrate answer controls. Sets reference specific approved or published questions. Changes to a question require a new review before the new revision can be used.

See [API contracts](API_CONTRACTS.md), [academic setup](ACADEMIC_ONBOARDING.md) and [verification](PHASE_07_3_TEST_MATRIX.md).
