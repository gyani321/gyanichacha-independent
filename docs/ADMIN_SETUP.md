# Admin Setup — Emulator Bootstrap (Phase 5A / 5B.1B)

**Status:** Emulator-only. There is **no** public admin registration and no HTTP endpoint that grants
privileges. Administrator roles are granted only by the bootstrap script below (Admin SDK) against
the local demo project. Phase 5B.1B added persistent emulator storage, the read-only
`admin:doctor` diagnostic and a recovery runbook; it did not change the role model.

## 1. Prerequisites

- Persistent emulators running: `npm run firebase:emulators` (UI http://localhost:4000). The
  launcher builds Cloud Functions, imports the last valid export and locks the project to
  `demo-gyanichacha`.
- The target identity must already exist in the Auth emulator with a verified email:
  - register it through the app (`/en/register`, adult step), then apply the verification link
    from the Emulator UI (Auth ▸ email action links), **or**
  - use a seeded account after `npm run firebase:seed`
    (seeded administrator: `admin@example.test`, role `admin`, synthetic demo password in
    `scripts/lib/seed-data.ts` — emulator only).
- Run `npm run admin:doctor -- --email <email>` first. It writes nothing and tells you exactly
  which precondition is missing.

## 2. Diagnose before repairing

```bash
npm run admin:doctor -- --email admin@example.test
```

The doctor is read-only and never prints passwords or tokens. It reports:

| Check              | What it means                                                           |
| ------------------ | ----------------------------------------------------------------------- |
| Auth connectivity  | Reachable / unreachable Auth emulator at `127.0.0.1:9099`               |
| Firestore connect. | Reachable / unreachable Firestore emulator at `127.0.0.1:8080`          |
| Functions build    | Whether `functions/lib/index.js` exists (run `npm run functions:build`) |
| Functions emulator | Whether callable Functions are actually serving on port 5001            |
| Identity           | Found (with UID) or missing in the Auth emulator                        |
| Email verified     | Whether the identity can pass the server check                          |
| Auth disabled      | Whether the account is disabled                                         |
| Custom claim role  | The `role` custom claim on the Auth record (or none)                    |
| Users document     | Whether `users/{uid}` exists, plus stored role/account kind/status      |
| Verdict            | READY or NOT READY with specific, actionable mismatches                 |

Exit code is `0` only when the identity is fully ready for the admin area.

### Interpreting failures

| Symptom                                                        | Cause                                         | Fix                                                                       |
| -------------------------------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------- |
| `Auth emulator unavailable … This is not a missing-user error` | Emulators are not running                     | `npm run firebase:emulators`                                              |
| `Firestore emulator unavailable`                               | Suite partially down / wrong port             | Restart the persistent suite; check `npm run firebase:doctor`             |
| `Functions are not serving`                                    | Functions build missing or emulator not ready | `npm run functions:build`, restart the suite                              |
| `Identity … missing`                                           | No Auth user for that email                   | Register a new synthetic admin identity, verify it, then bootstrap        |
| `Email is not verified`                                        | Verification step skipped                     | Apply the verification link in the Emulator UI, then re-run               |
| `Custom claim role` differs from `users/{uid}` role            | Partial/old bootstrap or stale session        | Re-run `npm run admin:bootstrap` once, then sign out/in                   |
| `users/{uid}` missing while identity exists                    | Auth identity imported without the profile    | Bootstrap once (idempotent)                                               |
| Wrong project / cloud-dev refused                              | Live project or cloud mode in the environment | Restore `.env.local` emulator values; never point at the live project     |
| `Existing account conflict … adult-learner`                    | Identity belongs to a learner/parent account  | Create a separate synthetic administrator identity; do not convert        |
| Account is not active                                          | Stored status is not `active`                 | Inspect `users/{uid}`; re-bootstrap only if the status change is intended |

A connectivity failure is never reported as "user not found". Phase 5B.1B separated these paths in
`scripts/lib/admin-diagnostics.ts`, and the bootstrap now refuses to guess.

## 3. Bootstrap command

```bash
npm run admin:bootstrap -- --email <synthetic-admin-email> --role super-admin
# roles: super-admin | admin | editor | reviewer   (default: super-admin)
```

What it does (idempotent):

1. Runs the emulator safety guard (demo project + loopback emulator env required; live projects and
   cloud-dev are refused — verified: exit 1 for `gyanichacha-913e9`; the launcher also refuses to
   store data for any project other than `demo-gyanichacha`).
2. Preflights Auth/Firestore/Functions and reports the failing category before touching data.
3. Loads the Auth user by email; refuses unknown or **unverified** identities.
4. Refuses to convert an existing learner or parent account, and refuses non-active accounts.
5. Creates/updates `users/{uid}` with the server-chosen role + `accountKind`
   (`super-admin`/`admin`/`staff`), active status and server timestamps.
6. Sets the `role` custom claim via Admin SDK and verifies it was applied.
7. Writes an `admin_bootstrapped` entry to `auditLogs`.

Re-running the same command reapplies the same role (no duplicates, no escalation path for anyone
else). Promoting a _different existing_ user requires re-running with that email — deliberate,
audited, operator-only. There is **no** automatic promotion on startup and no default super-admin
credential in the repository.

### `admin` vs `super-admin`

| Role          | Typical use               | Notes                                                                 |
| ------------- | ------------------------- | --------------------------------------------------------------------- |
| `super-admin` | Owner/operator            | All admin permissions, including `content.write` and `content.review` |
| `admin`       | Seeded demo administrator | Admin shell access but **no** `content.write`/`content.review`        |
| `editor`      | Curriculum editing        | `content.write`; no Overview/Users/Audit access                       |
| `reviewer`    | Curriculum review         | `content.review`; no Overview/Users/Audit access                      |

The seeded `admin@example.test` is role **`admin`**, not `super-admin`. If a workflow needs
`content.write`, bootstrap a separate verified identity. Expect the admin shell to hide or deny
modules the role cannot use; that is intended, not a bug.

## 4. Recovery runbook

### First start on a clean machine

```bash
npm run firebase:doctor      # confirms data dir, disk, ports, Functions build
npm run firebase:emulators   # builds Functions, starts empty, exports on exit
npm run firebase:seed        # optional synthetic demo data
npm run dev:local            # http://localhost:3001
```

### Register and verify a synthetic administrator

1. Open `http://127.0.0.1:4000` → Authentication → Add user, or register through the app.
2. Mark the email verified (Emulator UI, or use the verification link).
3. `npm run admin:doctor -- --email <email>` → expect identity found, verified, no `users` document.
4. `npm run admin:bootstrap -- --email <email> --role super-admin`.
5. `npm run admin:doctor -- --email <email>` → expect READY.
6. Sign in at `/en/admin/login`; if the browser held a stale session, sign out and back in.

### Emulator/process restart

1. Start the persistent suite (`npm run firebase:emulators`); it imports the last valid export.
2. `npm run admin:doctor -- --email <email>`. The identity, UID, role, claim and `users` document
   should all be preserved — no new account is needed.
3. If only the claim is stale, sign out/in in the browser. If the whole identity is gone, see
   "Invalid export" below; do not spam new accounts.

### Stale session after a reset or import

Sign out and sign in again so the client refreshes custom claims. A session whose UID no longer
exists must be discarded; the admin shell will deny it. Re-run the doctor to confirm the current
identity is the intended one.

### Invalid export

`npm run firebase:doctor` reports an invalid `current/`. On the next start the launcher moves it to
`quarantine/<timestamp>-invalid-export`, restores the newest valid snapshot and imports it. If no
valid snapshot exists it starts clean and says so. Nothing is deleted. See
`docs/EMULATOR_GUIDE.md` §4.

### Backup before risky work

```bash
npm run firebase:backup -- --label before-schema-change
```

Manual snapshots are protected from automatic rotation (up to five automatic snapshots are kept).

### Graceful shutdown

Press `Ctrl+C` once in the terminal running `npm run firebase:emulators` and wait for the export to
finish. Closing the terminal or killing the process can lose changes since the last successful
export; take a manual backup at milestones.

## 5. Using the admin area

1. `npm run dev:local`, open http://localhost:3001/en/admin/login
2. Sign in with the bootstrapped synthetic identity → lands on `/en/admin`.
3. Students/parents/unverified accounts are denied by the server (`getAdminContext`); the shell only
   mirrors that result.

## 6. Environment restrictions

- The npm scripts pin demo emulator env via `cross-env`; direct `tsx` runs without those env vars are
  refused by the guard. No passwords or keys are embedded in the script.
- Never run bootstrap against cloud credentials; there is no cloud bootstrap path yet. Production
  administrator provisioning will use ADC-backed server operations designed in the deployment phase
  (see `docs/CLOUD_DEPLOYMENT_PLAN.md`).
- The emulator data directory (`D:\GyaniChacha\emulator-data` by default) contains synthetic
  password hashes and claims. Treat it as sensitive and never commit or upload it.
