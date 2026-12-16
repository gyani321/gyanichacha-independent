# MVP Spark Deployment Guide — Render (Phase 6.1)

Deploy the existing app on Render against the live Spark project
`gyanichacha-913e9` via the trusted Next.js backend. No Blaze, no Cloud
Functions deploy, no Storage. **Stop at the approval checkpoint in §9 —
nothing here deploys without owner approval.**

## 1. Release candidate (owner)

```bash
git status            # review the full change set (Phases 5J.2–6.1)
git add -A            # after checking no .env*/keys staged (gitignored)
git commit -m "Phase 6.1 hosted Spark MVP release candidate"
git push              # to https://github.com/Mayur-112005/gyanichacha.git (owner approval only)
```

Confirm nothing sensitive is staged:
`git ls-files | grep -Ei "\.env|service-account|\.pem|key\.json"` must be empty
(templates `*.example` are fine).

## 2. Firebase service account (owner, Console/IAM)

Create a **dedicated** service account (never reuse the owner's login):

1. Google Cloud Console → IAM → Service Accounts → Create:
   name `gyanichacha-hosted-backend`, description "Render Spark runtime (Admin SDK)".
2. Grant exactly (project `gyanichacha-913e9`):
   - `roles/firebaseauth.admin` — verify ID tokens (incl. revocation checks),
     set/get custom claims during provisioning/contributor approval.
   - `roles/datastore.user` (Cloud Datastore User) — Firestore reads/writes
     via Admin SDK (transactions, queries). (If your console offers the
     narrower Firebase-specific roles, these two are the operative grants.)
   - `roles/storage.objectViewer` is **not** needed on Spark (Storage
     disabled); add only at Blaze activation.
   - No Owner/Editor, no `serviceusage`, no IAM-admin roles.
3. Keys → Add key → JSON → download. Store it only as the Render secret
   file (below). **Rotation:** create a new key, deploy, verify, then
   delete the old key in IAM. **Revocation:** delete the key in IAM;
   the runtime fails closed and must be redeployed with a new key.
4. If org policy blocks key creation on this account, alternatives:
   Workload Identity Federation (OIDC) for Render → restrict by repo/project
   condition — more setup; or keep the demo on `dev:cloud` locally. Do not
   copy personal ADC into Render under anyver circumstance.

## 3. Render service

Blueprint: repo contains `render.yaml` (free plan, Singapore, Node 24).
Or create manually: New Web Service → connect repo/branch `main` →
Runtime Node → Root Directory `.` →

- **Build Command:** `npm ci && npm --prefix functions ci && npm run build:hosted`
- **Start Command:** `npm run start:hosted`
- **Health Check Path:** `/api/health`
- **Plan:** Free first (see memory note in test report; upgrade to Starter
  ~$7/mo only if demo traffic/cold starts demand it — owner decision).

Environment (dashboard → Environment): values per
`docs/MVP_ENVIRONMENT_VARIABLES.md`. Public `NEXT_PUBLIC_*` must be set
**before first build** (they are inlined). Secret file: Environment →
Secret Files → filename `firebase-admin.json`, paste the SA JSON;
runtime path becomes `/etc/secrets/firebase-admin.json`
(`GOOGLE_APPLICATION_CREDENTIALS` is pre-set in render.yaml).

## 4. Firebase Console steps (owner)

1. Authentication → Settings → Authorized domains → Add:
   `<your-service>.onrender.com` (exact hostname Render assigns).
   Later also `gyanichacha.com` and `www.gyanichacha.com`.
2. Authentication → Sign-in method: Email/Password **enabled**;
   Google **enabled** (support email set). Email verification + password
   reset links use the authorized domain automatically — confirm the
   action URL domain in Authentication → Templates shows the production
   domain, never localhost/emulator.
3. Confirm existing Super Admin + tester identities untouched (no recreation).
4. Firestore → Rules: **keep the currently deployed deny-all rules**
   (owner-verified 2026-12-16; mirrored in repo as `firestore.hosted.rules`).
   Compatibility is proven by the Phase 6.1 B1 verification (35/35 backend
   suites under deny-all + client-denial rules test). ⚠️ Do **not** deploy
   the repo `firestore.rules` (permissive local/emulator ruleset) to this
   project — `firebase.json` points emulator tooling at it, so a stray
   `firebase deploy --only firestore:rules` would regress hosted security.
   If rules ever need redeploying, use `firestore.hosted.rules` explicitly.
   Indexes: none deployed (verified `[]`); none required by the
   equality-only backend queries.

## 5. First deploy verification (owner, on the onrender.com URL)

1. Open `/api/health` → `{"status":"ok","runtime":"hosted-spark"}`.
2. Open `/` (landing) and a class preview — public pages render.
3. Sign in as Super Admin → `/admin` loads (staging membership enforced).
4. Register a **new adult tester** account → verify email (link domain must
   be the onrender domain) → Super Admin grants staging access in
   **Users & Access** → tester signs in, auto-provisions, completes
   onboarding (board/class from the live catalogue).
5. Admin creates a lesson + external (YouTube) video via Content Studio →
   reviewer approves → Super Admin publishes.
6. Tester (matching board/class) sees the subject, opens the lesson,
   bookmarks it, marks complete; logs out/in — progress persists.
7. Unpublish the lesson → tester gets “not available”; an unapproved
   (non-member) account can register + verify but stays at
   “Your account is verified. Access is awaiting approval.”
8. Try an upload in Content Studio → clear Spark/Blaze explanation, no
   fake success.

Free-plan note: the service sleeps when idle; first request after sleep
takes ~30–60s. Wake it before the client demo.

## 6. Custom domain (after onrender.com is stable)

1. Render → Settings → Custom Domains → add `gyanichacha.com` (+ `www`).
2. Render shows exact DNS records — follow them at your registrar
   (root: A/ALIAS/CNAME flattening as instructed by Render; `www`: CNAME
   to the Render target if instructed). Do not improvise targets.
3. Wait for Render TLS verification (HTTPS certificate issued automatically).
4. Add both hostnames to Firebase Auth authorized domains (§4).
5. Optional: Render www→root redirect in custom-domain settings.
6. Re-run §5 checks on the custom domain (email links use it after the
   authorized-domain addition propagates).

## 7. Rollback

See `MVP_ROLLBACK_GUIDE.md`. Short version: revert to the previous Render
deploy (Dashboard → Deploys → Rollback) or redeploy the previous Git
commit; data is untouched (no migrations in this release).

## 8. What this deployment is NOT

Not a public launch: protected areas require approved staging membership;
minors cannot register; uploads are disabled until Blaze; analytics and
App Check enforcement remain off pending review.

## 9. ⚠️ Approval checkpoint — owner actions required

1. Approve/commit/push the release candidate (§1).
2. Create the service account + key; upload secret file (§2–3).
3. Create the Render service; set env; deploy.
4. Firebase Console authorized domains + rules comparison (§4).
5. Demo content in the real project via CMS (§11/`MVP_DEMO_CONTENT.md`).
6. Run §5 verification; only then connect the custom domain (§6).

**Nothing in this guide has been executed against Render, DNS, IAM, or the
real database by the agent.**
