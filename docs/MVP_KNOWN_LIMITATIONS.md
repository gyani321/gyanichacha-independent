# MVP Known Limitations — Hosted Spark Release (Phase 6.1)

## Release/demo limitations

1. **No file uploads hosted.** Spark has no Storage bucket; upload actions
   are disabled with a Blaze explanation. Text lessons and YouTube/external
   videos work. Emulator uploads still work locally.
2. **Render Free sleeps.** First request after idle takes ~30–60s (cold
   start). Wake the service before the client demo. Local measurement
   (~130 MB working set) suggests the 512 MB free instance fits demo
   traffic; if the demo needs many concurrent users, the smallest paid
   step is Render Starter — owner decision, nothing purchased.
3. **Restricted pilot only.** Registration is open at the Auth level but
   every protected callable requires owner-approved staging membership;
   non-approved users park at “Access is awaiting approval”. This is
   intentional for the demo and is **not** a public launch.
4. **Hosted Firestore rules are deny-all by design (verified Phase 6.1).**
   The deployed rules (owner-inspected 2026-12-16, mirrored as
   `firestore.hosted.rules`) deny every client read/write; all workflows run
   through the trusted backend. 35/35 backend suites pass under deny-all in
   the emulator. Never deploy the permissive local `firestore.rules` to the
   hosted project. Indexes verified empty; none required.
5. **App Check unenforced** (monitor-only prep). ID-token verification +
   membership/role checks + rate limiting are the active controls.
6. **Rate limiting is per-instance in-memory.** Adequate for a single
   Render instance demo; multi-instance hosting would need a shared store.
7. **No analytics** (measurement preserved but never initialized, pending
   privacy review) and no real guardian verification (parent/minor flows
   remain emulator-fixture/deferred exactly as in Phase 6).
8. **Bounded scans** in catalogue/learning reads (documented caps with
   `truncated` flags) — fine at demo scale; indexed queries are deploy-time
   work requiring owner approval.

## Future Blaze activation (Task 14, post-client-approval)

1. Upgrade project `gyanichacha-913e9` to Blaze (owner; keeps same project,
   Auth users, Firestore data, and memberships).
2. Provision the default Cloud Storage bucket; review/deploy
   `storage.rules` from this repo after comparing with deployed rules.
3. Grant the hosted service account `roles/storage.objectViewer` +
   `roles/storage.objectCreator` (least privilege for its prefix use) —
   or preferably a fine-grained bucket IAM binding.
4. Flip verified flags deliberately, in order:
   `NEXT_PUBLIC_FIREBASE_STORAGE_DEPLOYED=true` (rebuild required —
   inlined), then re-test upload→verify→publish→student-access journeys,
   then (optionally, later) evaluate deployed Functions vs keeping the
   Next.js transport, and Firebase App Hosting as an alternative host.
5. File access stays eligibility-gated: student file URLs remain
   short-lived signed URLs minted after published-revision checks —
   Blaze must not turn into public buckets or long-lived links.
6. Re-run the full acceptance list (deployment guide §5) on the Blaze
   configuration before enabling uploads for the client.
