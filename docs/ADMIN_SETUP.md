# Admin Setup — Emulator Bootstrap (Phase 5A)

**Status:** Emulator-only. There is **no** public admin registration and no HTTP endpoint
that grants privileges. Administrator roles are granted only by the bootstrap script below
(Admin SDK) against the local demo project.

## 1. Prerequisites

- Emulators running: `npm run firebase:emulators` (UI http://localhost:4000)
- The target identity must already exist in the Auth emulator with a verified email:
  - register it through the app (`/en/register`, adult step), then apply the verification
    link from the Emulator UI (Auth ▸ email action links), **or**
  - use a seeded account after `npm run firebase:seed`
    (seeded administrator: `admin@example.test`, role `admin`, synthetic demo password in
    `scripts/lib/seed-data.ts` — emulator only).

## 2. Bootstrap command

```bash
npm run admin:bootstrap -- --email <synthetic-admin-email> --role super-admin
# roles: super-admin | admin | editor | reviewer   (default: super-admin)
```

What it does (idempotent):

1. Runs the emulator safety guard (demo project + loopback emulator env required;
   live projects and cloud-dev are refused — verified: exit 1 for
   `gyanichacha-913e9` with and without emulator flags).
2. Loads the Auth user by email; refuses unknown or **unverified** identities.
3. Creates/updates `users/{uid}` with the server-chosen role + `accountKind`
   (`super-admin`/`admin`/`staff`), active status, server timestamps.
4. Sets the `role` custom claim via Admin SDK.
5. Writes an `admin_bootstrapped` entry to `auditLogs`.

Re-running the same command reapplies the same role (no duplicates, no escalation path
for anyone else). Promoting a _different existing_ user requires re-running with that
email — deliberate, audited, operator-only.

## 3. Using the admin area

1. `npm run dev:local`, open http://localhost:3001/en/admin/login
2. Sign in with the bootstrapped synthetic identity → lands on `/en/admin`.
3. Students/parents/unverified accounts are denied by the server
   (`getAdminContext`); the shell only mirrors that result.

## 4. Environment restrictions

- The npm script pins demo emulator env via `cross-env`; direct `tsx` runs without those
  env vars are refused by the guard. No passwords or keys are embedded in the script.
- Never run bootstrap against cloud credentials; there is no cloud bootstrap path in 5A.
  Production administrator provisioning will use ADC-backed server operations designed in
  the deployment phase (see `docs/CLOUD_DEPLOYMENT_PLAN.md`).
