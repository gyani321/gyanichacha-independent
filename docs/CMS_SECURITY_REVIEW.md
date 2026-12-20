# CMS Security Review (Phase 5I)

## Phase 8.3 · Current controls

The [permission matrix](CMS_PERMISSION_MATRIX.md) replaces older publication prerequisites. Private working copies, the publication grant and independent administrative hold are verified server-side. New attempts use only eligible current revisions. The reporting path checks delivery, conceals the reporter and enforces duplicate and hourly controls. Refer to the [8.3 matrix](PHASE_08_3_TEST_MATRIX.md) for local coverage and excluded live or Storage checks. Historical results below apply to their named phase.

## What was verified (integration + browser evidence in QA docs)

- **Authorization:** every CMS callable re-reads `users/{uid}` (verified email + active status +
  stored role) and contributor profile/scopes per request; client-supplied uid/role/owner fields
  are never trusted (contributorUid derived from token). Cross-contributor reads/edits denied;
  out-of-scope creation denied; student/parent CMS access denied by callables **and** rules.
- **Firestore rules:** new collections explicit-deny; chapters/topics/questions retain prior
  public-published/admin posture; privileged writes callable-only (ADR-034 unchanged in spirit).
- **Storage rules:** `pending/{uid}/…` writes limited to author claims in own folder with
  per-type size ceilings; reads owner/staff claims only; guessed-path reads by other
  contributors/students denied. Finalize re-verifies real object metadata + magic bytes —
  declared MIME alone never suffices.
- **Versioning integrity:** submitted/approved/published revisions immutable (tested);
  publish re-verifies approved state inside the transaction (stale-approval safe);
  self-review denied except for the audited [Super Admin workflow](CMS_CONTENT_LIFECYCLE.md).
- **Answer keys:** separate `questionKeys` docs, deny-all rules, returned only to
  owner/editor/super/reviewer preview paths.
- **Import:** dry-run zero writes, idempotent replay, duplicate skip (no silent overwrite),
  bounded rows (200), CSV-injection-safe failure reports, no URL fetching, no formula eval.
- **Environment locks:** CMS callables inherit the emulator/demo locks (requireAdmin gating +
  synthetic gate); nothing here is cloud-deployable until the 5B.1F accounts-domain split.

## Residual risks / production blockers (honest)

1. **No malware scanning** for uploaded files — magic-byte checks catch type spoofing, not
   malicious-but-well-formed files. Cloud publication of file-backed content is blocked until a
   scanning decision lands.
2. **No rate limiting** beyond callable authz + instance caps; abuse review needed pre-launch.
3. **App Check** remains monitor-stage (foundation only; `enforceAppCheck: false` everywhere).
4. **Suspended-token window for Storage rules:** a suspended contributor's existing token may
   still pass Storage rules until refresh/expiry; server-side finalize/content checks deny
   mutation/publication, and preview reads by staff remain governed — accepted residual for emulator sprint, revisit with token-revocation work.
5. **No real guardian verification / child-data flows** — synthetic fixtures stay emulator-only;
   legal review prerequisites unchanged from 5B.1F.
6. Rich-text safety relies on structured blocks (text-only rendering); future renderers must
   preserve escaping (no dangerouslySetInnerHTML paths exist today).
