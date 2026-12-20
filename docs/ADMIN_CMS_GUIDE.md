# Admin CMS Guide

## Phase 8.3 · Current workflow

Open **Content Studio** for resources, **Question Bank** for questions and sets, and **Assessments** for tests. Edit the existing title to make a correction. Publishing a validated version requires confirmation of student availability. See the [editing guide](CONTENT_EDITING_AND_REVISION_GUIDE.md).

Super Admin can grant or revoke direct publishing in **Contributors**, change assignments and suspend access. Use **Content Moderation** at the existing review-publish address for historical submissions, reported revisions, removal, audit history and release of administrative holds. See the [moderation guide](CONTENT_MODERATION_GUIDE.md). The [policy](DIRECT_PUBLISHING_POLICY.md) supersedes mandatory review steps in earlier chapters.

## Phase 8.1 · Membership and entitlements

Super Admin access configuration is described in the [premium content guide](PREMIUM_CONTENT_GUIDE.md). The policy applies across revisions and does not change approval or publication status.

## Phase 7.3 daily operations

Use Curriculum → Manage classes for the read-only [board gap preview and setup](ACADEMIC_ONBOARDING.md). Content Studio and Question Bank use the same [row actions](CMS_CONTENT_LIFECYCLE.md). Filter by Archived to restore a draft. Use Withdraw and edit on pending submissions. A verified active Super Admin can start review of their own submission, confirm quality, record a reason, approve and separately publish it.

In Question Bank choose **New content**. Set the shared curriculum, subject, chapter, topic, language and ownership. **Add question** adds rows up to 20. Use the disclosure control to collapse an editor, the arrows to reorder and the per-row checkbox to override academic details. Preview omits answers. Save draft processes all unfinished rows. Check each row's result. Correct any errors before retrying. **Submit selected for review** saves and submits only checked rows. A successful draft remains available if submission fails. Removing a row only removes it from this workspace. Save work before leaving the page.

After approval, open Question sets, pick the curriculum and eligible questions, arrange the order, save and submit the set for its own review. Add to set also appends an eligible question to an editable set. Hindi question text is optional. English statement and option labels are required by the current schema.

## Existing tools

All audiences below operate the website only (except initial super-admin bootstrap, a CLI task).

- **Dashboard** (`/admin`): platform counts + CMS operations (chapters, topics, pending reviews,
  approved-awaiting-publication, published, pending applications, contributors) from real
  `count()` aggregations.
- **Academic management:** Boards/Classes/Streams/Subjects/Curriculum (5B) plus **Chapters**
  and **Topics** with cascading curriculum selection and chapter→topics deep links.
- **Content management:** Videos, Notes & lessons (notes/lessons/resources), Question bank,
  Question sets — shared manager: filters, preview of the exact revision, draft edit, submit, archive.
- **Workflow:** Review queue (assign-to-self via Start review, preview, approve/request-changes/
  reject with comments) and **Publishing** (super-admin: approved queue →
  confirm publish → published library with reason-required unpublish).
- **Bulk import** (`/admin/import`): template download → CSV/JSON upload → dry-run preview →
  confirm → per-row results → failed-rows CSV. Structure imports need `content.write`;
  everything lands as drafts.
- **Contributors** (`/admin/contributors`, super-admin): applications list with filters,
  approve with scopes (`board:grade:subject` shorthand), request-info, reject, update scopes,
  suspend/reactivate — all audited + notified.
- **Audit logs** remain the evidence trail for every CMS mutation.

Owner demo flow (Class 8 Mathematics \"Rational Numbers\" / Science \"Force and Pressure\" are
already seeded as development samples): create chapter/topic in Admin → approve a contributor →
contributor uploads video/PDF/question → reviewer approves → super-admin publishes → verify in
Publishing library. Full step-by-step: `PHASE_05_COMPLETE_REPORT.md` §Owner testing guide.
