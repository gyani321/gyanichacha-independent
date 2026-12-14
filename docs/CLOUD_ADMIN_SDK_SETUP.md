# Cloud Admin SDK Setup (Phase 5J.1)

The trusted Next.js backend and the cloud CLI tools use Firebase Admin SDK with **Application Default Credentials (ADC)**. No keys are committed; nothing secret is ever placed in `NEXT_PUBLIC_*` variables.

## 1. Credential verification (owner, once)

```bash
gcloud auth login                                   # browser sign-in (done previously on this machine)
gcloud auth application-default login               # ★ REQUIRED for Admin SDK — creates ADC locally
gcloud config get-value account                     # shows the signed-in identity (no secrets printed)
```

Verified on this workstation 2026-12-13: `gcloud auth login` exists, but **ADC is missing** (`NO_ADC_FOUND` when Admin SDK initializes) — run the ★ step as the project owner. `firebase login` (used for CLI deploys) is separate from ADC and does not satisfy Admin SDK.

## 2. Least-privilege IAM (project `gyanichacha-913e9`)

For the human owner account used locally, project **Owner/Editor** already works. For a dedicated service account (recommended before any wider use), grant only:

- `roles/firebaseauth.admin` (verify tokens, read users, set claims)
- `roles/datastore.user` (Firestore reads/writes via Admin SDK — bypasses rules, so keep this account private)
- `roles/serviceusage.serviceUsageConsumer` (API access)

Create the key file outside the repo, reference it only via the server-side env `GOOGLE_APPLICATION_CREDENTIALS=/secure/path/key.json` (git-ignored `.env.cloud.local` may hold the *path*, never key contents). Rotate on personnel change.

### Auth compatibility note

`verifyIdToken` with user ADC works (refresh-token exchange), but token verification also relies on Google public certs + the project's Auth configuration; the Admin app must be initialized with the **pinned project** (dev:cloud enforces `FIREBASE_ADMIN_PROJECT_ID=gyanichacha-913e9`, emulator hosts rejected). Emulator mode needs no credentials.

## 3. Exact Windows (PowerShell) command sequence

Run from `C:\Users\MAYUR\Desktop\gyanichacha`. **Always dry-run first** (the commands without `--apply`); each `--apply` line below is a separate explicit owner confirmation.

```powershell
# 0. Credentials (once) + verify
gcloud auth application-default login
gcloud config get-value account
npx firebase projects:list

# 1. Dry-runs (no writes) — replace <UID> with your existing verified account UID
#    (Firebase Console → Authentication → Users → copy UID; never an email in code)
npm run cloud:staging:grant -- --uid <UID> --days 30
npm run cloud:reference:init
npm run admin:bootstrap:cloud -- --uid <UID> --role super-admin

# 2. Applies (owner approval per line)
npm run cloud:staging:grant -- --uid <UID> --days 30 --apply --project gyanichacha-913e9 --confirm gyanichacha-913e9
npm run cloud:reference:init -- --apply --project gyanichacha-913e9 --confirm gyanichacha-913e9
npm run admin:bootstrap:cloud -- --uid <UID> --role super-admin --apply --project gyanichacha-913e9 --confirm gyanichacha-913e9

# 3. Start Spark mode (frontend + trusted backend; no emulators)
npm run dev:cloud
```

### Using your existing verified account as Super Admin

1. In the Firebase Console (project `gyanichacha-913e9`) → Authentication → Users, open your already-verified account and copy its **UID**.
2. Run the dry-runs above, then the three `--apply` commands (membership → reference data → bootstrap). Bootstrap refuses unverified/disabled identities and learner/parent conversion, writes `users/{uid}` with role `super-admin`, sets the role claim, writes an audit entry, and verifies claim/document agree.
3. `npm run dev:cloud`, open `http://localhost:3001/en/login`, sign in with that same verified account.
4. The resolver reads your authoritative server state (`getMyAccount`/`getAdminContext` through the Next backend): staff with `admin.access` land on the admin workspace (`/en/admin`). Your membership (`stagingTesters/{uid}`) is re-checked on every request; revoking it (`cloud:staging:grant -- --revoke …`) immediately re-parks the account at the awaiting hub.
5. Role changes happen only through the bootstrap tool (no in-app role editing); nobody is promoted automatically.

## 4. Exact owner command sequence (each apply step needs explicit confirmation)

```bash
# 0. Verify credentials + project (read-only)
gcloud config get-value account
npx firebase projects:list

# 1. Dry-runs (no writes)
npm run cloud:reference:init
npm run cloud:staging:grant -- --uid <VERIFIED-OWNER-UID> --days 30
npm run admin:bootstrap:cloud -- --uid <VERIFIED-OWNER-UID> --role super-admin

# 2. Inspect the verified account (read-only): use Firebase Console → Authentication → Users
#    (copy the UID; confirm email verified). There is no email-keyed lookup by design.

# 3. Grant staging membership (apply) — membership alone grants NO role
npm run cloud:staging:grant -- --uid <UID> --days 30 --apply --project gyanichacha-913e9 --confirm gyanichacha-913e9

# 4. Initialize reviewed reference data (apply) — 18 records, create-only
npm run cloud:reference:init -- --apply --project gyanichacha-913e9 --confirm gyanichacha-913e9

# 5. Bootstrap the ONE designated super-admin (apply; idempotent; verifies claim+doc)
npm run admin:bootstrap:cloud -- --uid <UID> --role super-admin --apply --project gyanichacha-913e9 --confirm gyanichacha-913e9

# 6. Start cloud mode and sign in with that verified account
npm run dev:cloud
```

No email is hardcoded anywhere; the first registered user is never auto-promoted. Revocation: `npm run cloud:staging:grant -- --uid <UID> --revoke --apply --project gyanichacha-913e9 --confirm gyanichacha-913e9` (flip status + audit), and demotion via a reviewed admin procedure (no self-service role editing exists).

## 4. Failure modes (fail-closed)

Missing ADC → Admin init throws `NO_ADC_FOUND` (server returns `internal`, tools exit 1). Wrong project/emulator vars → explicit refusal. Unverified/disabled identity → bootstrap/grant refuse. Differing existing reference docs → initializer aborts without writes.
