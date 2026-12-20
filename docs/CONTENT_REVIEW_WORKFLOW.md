# Content review workflow

## Phase 8.3 · Optional review

Review and self-review no longer gate an authorized educational publication. **Content Moderation → Legacy pending content** lets a permitted author inspect, edit or directly publish a previously submitted, under-review, approved or changes-requested item. No automatic transition occurs. **Start review** in the optional queue reopens the selected preview with the applicable decision controls. A new draft supersedes the old pending submission while preserving its record. [Current policy](DIRECT_PUBLISHING_POLICY.md) and [guide](CONTENT_MODERATION_GUIDE.md).

## Earlier review procedures

[Phase 7.3 actions and authorization](CMS_CONTENT_LIFECYCLE.md) govern restoration, withdrawal and review.

Unified lifecycle for every content type (pure transition table in
`functions/src/modules/cms/workflow.ts`, unit-tested):

```
draft → submitted → under_review → approved → published → unpublished → archived
                     ↘ changes_requested → draft → submitted
                     ↘ rejected
```

Rules enforced server-side (transactional):
- Only `draft`/`changes_requested` revisions are editable (owner contributor or editor/super);
  submitted/under-review/approved/published revisions are immutable for everyone.
- Changes requested can return to draft on edit. Withdraw pending work before editing. Restore archived content into a new revision.
- Review: `startReview` assigns the reviewer (`submitted → under_review`); only the assigned
  reviewer or a super-admin may decide (`approveRevision`, `requestRevisionChanges`,
  `rejectRevision`) with an optional comment stored on the revision + contributor notification.
- Verified, active Super Admin self-approval requires an explicit quality confirmation and a reason recorded in the audit log. All other roles are excluded.
- Publishing (super-admin only) re-verifies inside the transaction: exact approved revision
  (stale approvals refused), active curriculum/chapter/topic chain, verified file assets,
  ownership declaration. It supersedes the previously published revision (→ unpublished,
  retained for history) and writes the `publishedContent/{contentId}` projection.
- Unpublish (super-admin, reason required) removes the projection immediately, audits and
  notifies the contributor; downloaded copies obviously cannot be recalled (documented).

UI: `/admin/review` queue + preview with checklist, comment, approve/request-changes/reject;
`/contributor/submissions` shows status + review comments + history; notifications panel lists
workflow events. Reviewers see no user-management or publishing controls (nav-filtered, and
callables independently enforce).
