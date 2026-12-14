# Video Management (Phase 5D)

Sources: (A) direct MP4/WebM upload ≤25 MiB through the asset pipeline
(`CONTENT_UPLOAD_ARCHITECTURE.md`); (B) external YouTube links only —
`watch`/`youtu.be`/`shorts`/`live` forms parsed to an 11-char ID server-side
(`parseYouTubeVideoId`), stored ID-only. Embed HTML, other hosts, bad schemes and malformed
URLs are rejected; the server never fetches URLs; playback UI links out (no iframe autoplay,
no tracking embeds — student-facing embeds need a separate privacy review in Phase 6).

Metadata (on the revision): chapter/topic refs, localized titles, learning language, duration,
difficulty, contributor (derived from token, never client-supplied), ownership declaration,
source type + `assetId` xor `externalVideoId`, workflow status via the unified lifecycle.

UI: `/contributor/videos` and `/admin/videos` (shared `ContentManager`): cascade selector,
source toggle, resumable upload with progress/cancel/retry-by-reupload, external URL field,
preview (uploaded `<video controls>` via authorized download URL; external via watch link +
metadata), save draft, submit for review. Library filters by status/search; staff see all,
contributors only their own.

Production notes (not implemented): transcoding/adaptive streaming, CDN egress costs, captions —
Firebase file playback here is a management/preview system, not a streaming platform.
