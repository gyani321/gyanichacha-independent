# CMS content lifecycle · Phase 8.3

This is the current workflow for lessons, videos, notes, resources, questions, question sets and assessments. Use **Create → Save Draft → Preview → Publish**. Authors with permission can also publish directly from a valid editor after confirming student availability. The [publishing policy](DIRECT_PUBLISHING_POLICY.md) supersedes the Phase 7.3 review and self-approval gates.

## What to do next

Open Content Studio, Question Bank, Assessments, Contributor Studio or Content Moderation. Find the existing title. Main actions are visible on the row. Open **Content actions** for secondary operations. Only actions permitted for the signed-in user and current state are available. The server checks again on every write.

| State | Available actions | Student access |
| --- | --- | --- |
| Draft | Preview, Edit or Continue Editing, Save Draft, duplicate, Publish, archive. Optional CMS review remains available. | Private |
| Published | Preview, Edit, Save Draft, Publish Update, Unpublish, Unpublish and Edit, duplicate, history, archive with removal confirmation | Current published version, subject to eligibility |
| Published — unpublished changes available. | Preview Published Version, Preview Draft, Continue Editing, Save Draft, Publish Update, Discard Unpublished Changes, Unpublish, history | Previous publication only |
| Unpublished | Preview, Edit, Save Draft, Republish, duplicate, archive, history | Unavailable until explicit publication |
| Archived | Preview, Restore as Draft, duplicate when permitted, history | Restoring creates private work |
| Submitted, Under review, Changes requested or Approved | Preview, Edit, Publish directly with permission, archive, history | No automatic publication. Any existing live version stays visible until removed or replaced. |
| Rejected | Edit a correction as a draft or archive | Rejection cannot be published in place |

A moderation hold takes precedence over publishing rights. The author may prepare corrections within scope. Only Super Admin can clear the hold with a reason. Release, restoration, review and a permission grant never publish anything.

## Editing and publication

- **Edit** loads the full record. Opening it creates no extra version. On the first saved change to a publication, the server allocates a draft in the same content family. Later saves reuse it. A pending submission superseded by an edit retains its earlier review details and leaves the actionable queue.
- **Publish Update** validates the saved draft and atomically replaces the delivery pointer. The earlier publication and its audit history survive. A failed publication leaves the previous live version in place and the saved work private.
- **Unpublish** requires a reason and confirmation. Unpublishing removes the delivery projection. CMS revision records and question keys remain. **Archive** removes live availability before retirement. Restoration allows a new edit.
- **Duplicate** starts a separate resource. Use Edit for a correction to keep existing links, progress and access policy. Give a copied question a distinct statement. Verify the access classification before publishing a separate copy.
- **Revision History** shows creation, publication, editing actor, status and available change summaries. Restore a previous version as a new draft after dealing with any open draft. Restore never edits that historical publication.
- Question sets and assessments require current published questions and valid private keys. Changing a question does not alter any existing attempt. Review the affected assessment, choose the new published version and publish an update before offering new attempts.

For detailed steps see [editing and revisions](CONTENT_EDITING_AND_REVISION_GUIDE.md), [moderation](CONTENT_MODERATION_GUIDE.md) and [verification](PHASE_08_3_TEST_MATRIX.md).

<details>
<summary>Historical Phase 7.3 procedure, superseded for publication by Phase 8.3</summary>

## CMS content lifecycle · Phase 7.3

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

</details>
