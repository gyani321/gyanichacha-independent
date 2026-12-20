# Content moderation

Phase 8.3 keeps the existing **/en/admin/review-publish** and
**/hi/admin/review-publish** addresses. Open **Content Moderation** from the
admin sidebar. The server checks every action against the current account,
role, academic scope, content owner, publication rights and any active hold.
Contributors use their own Studio. Only Super Admin can read and decide student reports.

## Find and inspect content

- Select All content, Published, Draft, Unpublished, Archived or Legacy pending
  content. Narrow the library by title, author, type, academic location and
  status. Load more when the current page has no match. Open Assessments to
  work with quizzes and their question revisions.
- **Preview Published Version** shows what is delivered. **Preview Draft**
  shows private changes. Use **Revision History** to check who edited and
  published each version and inspect administrative events. A direct
  publication does not certify an independent review.
- For a pending submission, preview it, check attribution and eligibility,
  then edit, publish directly if permitted, or archive with a reason. Opening
  this view makes no changes. **Review queue** remains an optional route.
  Start review now opens the decision panel. Existing under-review records
  can also be opened there. See the [policy](DIRECT_PUBLISHING_POLICY.md).

## Report a problem

Authenticated learners select **Report Content** on an accessible learning
resource or the applicable assessment or question in their own attempt.
Choose incorrect educational information, incorrect question or answer,
incomplete content, broken video or resource, inappropriate content,
copyright concern, or other. Give an optional explanation of up to 600
characters. Exclude names, personal details and credentials.

The server verifies access to the resource revision or the exact item in the
learner's attempt. It stores the reporter reference privately. One accepted
report per account, kind, resource and revision is allowed, with at most five
accepted reports per account in a rolling hour. A different category does
not create another report on the same version. Reporting alone never
unpublishes material.

## Investigate and act

1. As Super Admin, select **Reported content**. Search and filter by status,
   then open **Affected revision**. Read the version that was actually
   reported, even if a newer edition has since been published.
2. Record a specific reason of 3–1,000 characters. Choose **Under
   investigation**, **Dismiss**, **Request corrections** or **Resolve**.
   A correction request sends that reason to the original author. Keep it
   focused on the material. Never copy personal details from a report.
   The moderation list omits reporter identities. The decision records the
   actor, action, reason, affected revision and server time. If another
   moderator has acted, reload the report and reconsider before submitting.
3. Use **Manage current version** to fix the material. For a safe live
   correction use **Edit**, preview, then **Publish Update**. Preserve
   the original author and check the access policy. For a safety,
   rights or serious accuracy concern, use **Unpublish** or **Unpublish
   and Edit** immediately. Confirm and give the reason. Archive material
   that should stay out of circulation.
4. When Super Admin removes another author's publication, the system places
   a hold on that resource. The author may prepare corrections subject to
   editing rights. The hold blocks publication, including after restoration.
   Review the fix and release the hold as Super Admin with a reason.
   Releasing a hold leaves the work offline until explicitly republished.
   Resolving a report does not clear a hold.
5. Recheck student delivery with the proper grade and entitlement. If a
   question changed, publish the corresponding assessment with current
   question revisions before allowing new attempts. Keep existing attempts,
   grades and rewards intact. Resolve the report after checking the correction.

For a private save, failure recovery and historical restoration see the
[editing guide](CONTENT_EDITING_AND_REVISION_GUIDE.md). Never edit production
Firestore records manually to move an item between states.
