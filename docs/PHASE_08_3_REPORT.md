# Phase 8.3 · Direct publishing, editing and moderation

**Locally verified · 2026-12-20.** The working tree is
based on `4b572ccf2eaf3d64de03b6e7d721589da25b68a5` and includes local 8.1
membership and 8.2 billing changes absent from that commit. This work made
no commit, push, deployment, live data change or Phase 9 change.

## Outcome for authors

An author with publishing permission can finish a half-written lesson on the
same resource. **Edit** opens the current version. **Save Draft** keeps the
work private while students continue to read the existing publication.
**Continue Editing** returns to the saved changes. After preview, **Publish
Update** switches delivery to the corrected revision. For a serious error,
**Unpublish and Edit** first removes student access with a reason and
confirmation. The author may later republish without recreating the lesson.

- [Direct publishing policy](DIRECT_PUBLISHING_POLICY.md) covers grants,
  approval, ownership, scope, holds and optional review.
- [Lifecycle and action matrix](CMS_CONTENT_LIFECYCLE.md) and [editing
  guide](CONTENT_EDITING_AND_REVISION_GUIDE.md) cover all seven material
  families, private saves, conflict recovery and version history.
- [Moderation guide](CONTENT_MODERATION_GUIDE.md) covers student reporting,
  privacy, investigation, correction requests and administrative holds.
- [Verification matrix and screenshots](PHASE_08_3_TEST_MATRIX.md) records
  the actual tests and their limits. [API](API_CONTRACTS.md), [schema](DATABASE_SCHEMA.md)
  and [security](SECURITY.md) document the server contract.

## Why Start review appeared to lead nowhere

Inspection of the pre-change `src/components/cms/review-publish.tsx` at the
base commit found a gap between the row and preview actions. **Start review**
was offered on a submitted row. The success handler closed the preview and
reloaded the queue. Once under review, the row lost Start review. Approval
controls were inside the reopened preview, subject to assignment or Super
Admin authority. A self-approval additionally needed quality confirmation
and a reason. Publication was in a separate Approved section.
`functions/src/modules/cms/review.ts` required both an approved version and
Super Admin publication authority. Completing Start review alone could
never publish the record.

The current optional review handler reopens the selected preview with the
applicable decisions. **Content Moderation → Legacy pending content** also
supports direct publication or correction by an authorized publisher. Local
fixtures exercise both paths. This diagnoses the code path matching the
reported symptom. The deployed bundle, live assignments and status of each
named record were not inspected.

## Assessment reports and revision history

Students can report the assessment below the question and navigation area.
Question reports stay with the individual question. Each report retains its
original assessment or question revision and attempt reference. After an
update, the moderator can view the reported material alongside the current
title. Revision history labels older snapshots **Earlier release** or
**पिछला प्रकाशित संस्करण** and shows the current record’s status on its
matching revision. This display change does not alter the saved snapshots.

## Integrity and compatibility

Only successful explicit publication changes student delivery. The server
rechecks the actor, grant, owner, source and target context, hold, version,
file eligibility, mandatory material, private question keys and applicable
grading rules. A stale edit fails. Retrying an acknowledged or uncertain
save cannot silently replace a newer revision. Material forms offer opt-in
20-second draft autosave. Batch, set and assessment forms use explicit
saves. Keep the tab open after network failure until a save is confirmed.

CMS publication updates the single live projection transactionally.
Unpublishing removes only that projection. The controls record and history
retain removal, authorship and audit information. Membership policy stays
attached to the stable identity. A new assessment attempt requires current
published references. Prior attempts preserve grading inputs, expiry, marks
and results. Learning progress remains revision-aware while duplicate
completion and correct-answer rewards are prevented. Corrections never turn
on payment processing or file uploads. No AI retrieval service exists in
this implementation.

No migration is required. Legacy states remain readable in place. A
superseded review keeps its history. Older assessment definitions acquire
their historical snapshot on an explicit change, with no background
backfill or automatic publication. No educational records or private keys
need to be deleted.

## Owner release procedure

These steps are for the owner after separate release authorization. Perform
the live acceptance steps only with approved staging testers and synthetic
material in an approved test scope.

1. Review the entire local release diff and untracked source files, including
   the 8.1 and 8.2 dependencies. Include the new CMS, learning, client and
   message modules. Exclude local archives, build outputs, emulator data,
   logs, environment files and credentials. Make the reviewed release
   available through the existing owner-controlled private Git workflow.
   Record the selected release and previous Render deploy ID. Deploying the
   base commit alone omits the local features.
2. In the existing Render **gyanichacha** Node service, keep the existing
   free Spark arrangement and automatic deployment disabled. Compare
   [render.yaml](../render.yaml) and [the hosted template](../.env.hosted.example).
   Use the repository root, Node 24, and the following build and runtime
   settings. Keep the existing public Firebase web configuration for this
   project at build time, including API key, storage bucket identifier,
   messaging sender ID and app ID. Do not copy local demo values.

   ```text
   NODE_VERSION=24
   NEXT_PUBLIC_APP_ENV=staging
   NEXT_PUBLIC_FIREBASE_PROJECT_ID=gyanichacha-913e9
   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=gyanichacha-913e9.firebaseapp.com
   NEXT_PUBLIC_USE_FIREBASE_EMULATORS=false
   NEXT_PUBLIC_FIREBASE_CLOUD_DEV=false
   NEXT_PUBLIC_FIREBASE_FUNCTIONS_DEPLOYED=false
   NEXT_PUBLIC_FIREBASE_STORAGE_DEPLOYED=false
   GOOGLE_APPLICATION_CREDENTIALS=/etc/secrets/firebase-admin.json
   ```

3. Retain the existing least-privilege Render secret file at that path.
   Leave emulator hosts, local test switches, debug tokens, alternate
   credentials, `BILLING_TEST_MODE` and payment secrets unset. Keep current
   staging memberships, Auth authorized domains and direct-client deny-all
   [hosted rules](../firestore.hosted.rules). Never deploy the emulator
   `firestore.rules` to staging. This release requires no Firebase CLI
   deployment, Functions deployment, Storage activation, paid plan or
   payment provider.
4. Set the Render build command to
   `npm ci && npm --prefix functions ci && npm run build:hosted`, start command
   to `npm run start:hosted` and health check path to `/api/health`.
   Select the reviewed revision in **Manual Deploy**. Rebuild from source
   so the hosted public flags are inlined. Never upload the local demo
   build. Wait for a successful build and healthy service. Check for
   configuration or index errors before authorizing publication.
5. Request `https://<existing-host>/api/health`. Expect HTTP 200 with
   `{"status":"ok","runtime":"hosted-spark"}`. This tests liveness.
   Authenticate a permitted Super Admin at `/en/admin/login` to verify
   server access. A signed-out visitor and an unapproved identity must be
   unable to use protected operations. Verify that client requests use
   the site's `/api/backend/` routes and never an emulator.

## Owner live acceptance

1. **Read-only first.** In `/en/admin/review-publish` search for each of
   Understanding Fractions, Addition and Subtraction of Fractions,
   Fractions on a Number Line and xyz. Check type, author, academic context,
   history, live status and any pending version. A pending item should
   expose Preview, Edit and the authorized publication action without
   another review. Record differences from expectations. Leave all four
   unchanged unless the owner makes an explicit per-item decision.
2. **Grants.** Record the approved test contributor's original settings.
   At `/en/admin/contributors` verify the assignment, grant direct
   publication, and use a separate signed-in session at
   `/en/contributor/notes`. Publish one clearly marked synthetic lesson
   within that scope. Confirm that an ordinary learner has no editor and
   an out-of-scope location cannot be used. Revoke the grant and verify
   a private edit remains possible but publication is denied.
3. **Revisions.** In `/en/admin/content-studio` create and publish a
   separate test lesson. Save an incomplete update, sign out and back in,
   then continue editing. Compare the student page in another session
   before and after Publish Update. Verify unchanged content ID, a new
   revision, original author, editing actor and direct publication event.
   Try discard, a stale second tab, unpublish with a reason, republish,
   archive and restore. Check `/hi/admin/content-studio` at mobile width.
4. **Moderation.** As an eligible adult learner report the delivered test
   lesson. In Reported content inspect the affected revision, investigate
   and request corrections. As Super Admin unpublish the contributor's
   test lesson. Verify its disappearance from learning and the hold even
   after a contributor's grant is restored. Release explicitly, verify it
   stays offline, then publish the correction and resolve the report.
5. **Questions and access.** Use `/en/admin/question-bank` and
   `/en/admin/assessments` with an isolated test question and assessment.
   Change a key and marks after starting an attempt. Check the original
   deadline, result and reward count, then publish the assessment update
   and check a new attempt. Confirm the existing premium policy using
   eligible and ineligible test learners. Check `/en/admin/membership`
   without changing plan prices, subscriptions or payment settings.
6. **Close out.** Review revision and moderation events and
   `/en/admin/audit-logs`. Remove test publications through authorized
   unpublish/archive actions, resolve the synthetic report and restore
   contributor grants and scopes to their recorded values. Keep audit
   history. Record live results separately from the local matrix.

If a release check fails, stop testing and pause availability or publication
before further edits. Preserve case records, attempts, audit logs and live
pointers. A previous deployment can only be used after confirming data
compatibility. Once 8.3 writes exist, an older backend may ignore holds or
pinned grading rules. Keep the service unavailable until a compatible fix
is deployed. Never roll back by rewriting published history. See the
[deployment](MVP_SPARK_DEPLOYMENT_GUIDE.md) and [rollback](MVP_ROLLBACK_GUIDE.md)
guides for the existing service.
