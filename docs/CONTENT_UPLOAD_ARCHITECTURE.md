# Content Upload Architecture (Phase 5D/5E/5I.5)

## Phase 8.3 · Existing attachments

Editors hydrate existing asset IDs. Detaching a resource file changes the draft only. Publication validates ownership or permitted staff access, verification status and a matching file kind. The hosted Spark interface retains the Storage capability gate. External video links and text lessons, notes and resources remain available without enabling uploads.

Pipeline (identical for video files, PDFs, images):

1. **Intent** — `createUploadIntent` (callable): caller must be editor/super-admin or approved
   contributor; kind/size/MIME ceilings enforced (video ≤25 MiB MP4/WebM, PDF ≤10 MiB,
   image ≤5 MiB PNG/JPEG/WebP); server generates `assetId` + path
   `pending/{uid}/{assetId}/{sanitizedName}`; `assets` doc created (`pending`).
2. **Upload** — browser SDK resumable upload (`uploadBytesResumable`) with progress + cancel.
   Storage rules allow only author claims (contributor/editor/super-admin) into their own
   `pending/{uid}/` folder with per-type size ceilings; staff claims may read; students denied.
3. **Finalize** — `finalizeAsset` reads real Storage metadata (size + contentType) and magic
   bytes (`%PDF-`, PNG/JPEG/WebP signatures, MP4 `ftyp`, WebM EBML). Status `verified|rejected`
   is recorded with the method/detail. Only `verified` assets can be referenced by revisions;
   publishing re-checks verification.
4. **Preview** — authorized readers only (owner/staff claims/reviewers via rules + callable
   `getAsset`); download URLs are minted on demand, never permanent public links for private files.

Security notes: declared MIME is never trusted alone (finalize verifies actual object);
path traversal impossible (server-generated segments, sanitized filename); orphan pending
objects remain private and unpublishable; **malware scanning is not implemented** — a real
production blocker documented in `CMS_SECURITY_REVIEW.md`, never simulated as passed.
Bytes are never stored in Firestore; metadata lives in `assets`.
