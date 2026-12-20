# Direct publishing policy

Phase 8.3 replaces the mandatory independent review and Super Admin self-review gates for educational publication. This policy takes precedence over earlier CMS publishing instructions. It does not change contributor application review, student eligibility, staging approval, assessment grading or payment permissions.

## Who can publish

| Verified active account | Prepare and edit | Publish and remove from delivery | Additional authority |
| --- | --- | --- | --- |
| Super Admin | All educational content | All eligible versions | Assign scope, grant and revoke publishing, suspend access, manage access policies, decide reports and clear holds |
| Editor | Existing staff writing scope | Requires explicit `users/{uid}.directPublishing === true` | No contributor management or moderation authority |
| Approved contributor | Own material within assigned academic scope | Requires explicit `contributorProfiles/{uid}.directPublishing === true` in addition to ownership and current scope | No admin access |
| Reviewer | Optional review of eligible submissions | None | Existing review and grading permissions only |
| Admin with read access | Inspect under existing read permissions | None | Existing administration permissions only |
| Learner, guardian, ordinary account or visitor | None | None | Authenticated eligible learners can report material they actually receive |

Missing grants default to disabled. Super Admin authority comes from the stored role. Backend identity, email verification, account status and applicable staging membership checks still run. Authoring and publication are separate capabilities. Revoking publication leaves authorized draft work available. Suspension or loss of the matching academic assignment removes that access. Changing a contributor grant does not grant an admin role or publish any material.

In **Admin → Contributors**, locate the approved application. Verify the board, class, subject and curriculum assignments. Use **Grant publishing permission** or **Revoke publishing permission** and confirm. The same workspace retains scope editing and suspension. The existing trusted administrative API also accepts an explicit editor grant through `setPublishingAccess({ uid, enabled })`. Only Super Admin can make that call. Avoid console edits, which would omit the grant audit.

## Publication contract

1. Create or open the existing resource, save a private draft when needed and preview the material. Choose **Publish**, **Publish Update** or **Republish** and confirm student availability.
2. The server checks the current actor, ownership, source and target academic context, permission, expected version, holds, educational fields and file verification. It validates question keys privately and requires current, eligible published question revisions for sets and assessments.
3. The transaction records the actor, method `direct`, revision ID and server time. A CMS publication replaces the single delivery pointer. Assessment publication snapshots the definition and updates the active definition. Review records survive. Direct publication does not manufacture an approval.
4. A new live version is still constrained by the learner's eligibility and the existing free, premium or earned access policy. The authoring forms cannot assign a new policy. Use the existing Super Admin Membership controls for an explicit policy change.
5. A removal needs a reason. Super Admin removal of another author's material applies an administrative hold. A hold blocks publication until Super Admin records a release reason. Release leaves the resource private.

Optional review remains available for feedback. Reviewers cannot approve their own work. The optional self-approval controls for a Super Admin record the nature of that decision. Neither optional decision is a prerequisite for authorized direct publication.

No automatic migration, grant, publication, live write, Storage activation or billing change is part of this policy. See the [lifecycle](CMS_CONTENT_LIFECYCLE.md), [editing guide](CONTENT_EDITING_AND_REVISION_GUIDE.md) and [moderation guide](CONTENT_MODERATION_GUIDE.md).
