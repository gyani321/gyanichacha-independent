# Content Publishing Architecture (Phase 5G)

Publishing is a projection, not a status flag on a public collection:

- `contentRevisions/{revisionId}.status = published` (immutable revision, exact approved doc).
- `publishedContent/{contentId}` — safe public-safe metadata projection (titles, curriculum
  refs, language, source refs: verified `assetId` or `externalVideoId`, never answer keys,
  never review history, never contributor emails). Client rules deny direct reads in this
  sprint; Phase 6 student APIs will expose it through scoped callables.
- Publishing (super-admin only, `content.publish`): verifies approved status, parent chain
  not archived, asset verification, ownership declaration — all in one transaction; previous
  published revision flips to `unpublished` (superseded, retained).
- Unpublish (reason required): deletes the projection in the same transaction, audits,
  notifies contributor. Archive is separate and blocked for published revisions.
- Emergency moderation = unpublish with reason (immediate listing removal; Storage bytes stay
  private under owner/staff rules; no public URLs exist to revoke).

Dashboard: `/admin/publishing` (approved queue with confirm, published library, unpublish
with reason). Contributors see published status in their libraries/submissions; students see
nothing of the CMS until Phase 6.
