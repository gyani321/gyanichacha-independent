# Emulator Guide

**Status:** Firebase Emulator Suite implemented and exercised on Windows with Java 22. Data
persists across restarts outside Git (Phase 5B.1B). No cloud services are used and no billing is
enabled.

## 1. Prerequisites

| Requirement      | Current state                                      |
| ---------------- | -------------------------------------------------- |
| Node.js          | 24.15.0 (project engine `>=20.9.0`)                |
| npm              | 11.12.1                                            |
| Java             | 22.0.1                                             |
| Firebase CLI     | project-local `firebase-tools` 15.39.0             |
| Firebase project | `demo-gyanichacha` (demo-only, no cloud resources) |

Java is required by the Firestore and Storage emulators. `firebase-tools` currently warns that
version 16 will require Java 25 or newer. Upgrade Java before moving to `firebase-tools` 16.

If Java is missing, install a supported JDK (Temurin or Microsoft OpenJDK are suitable) and confirm:

```bash
java -version
```

Do not skip emulator tests when Java is missing; report the blocker instead.

## 2. Emulator ports

Configured in `firebase.json` and bound to `127.0.0.1`:

| Service         | Port                       |
| --------------- | -------------------------- |
| Authentication  | 9099                       |
| Firestore       | 8080                       |
| Cloud Functions | 5001                       |
| Cloud Storage   | 9199                       |
| Emulator UI     | 4000                       |
| Emulator Hub    | 4400 (reserved by the CLI) |

All services use the same demo project ID: `demo-gyanichacha`. The launcher and every helper script
refuse any other project or cloud-dev mode.

## 3. Persistent data

Default location on Windows:

```text
D:\GyaniChacha\emulator-data\
  current\        # import source and --export-on-exit target
  snapshots\      # timestamped manual and automatic snapshots
  quarantine\     # invalid/failed exports, never deleted
```

The data directory must stay **outside the Git working tree**. Override it (for example on another
machine or drive) in `.env.local`:

```dotenv
GYANICHACHA_EMULATOR_DATA_DIR=D:\GyaniChacha\emulator-data
# Optional: abort startup below this free-space threshold (default 2048 MB)
GYANICHACHA_EMULATOR_MIN_FREE_MB=2048
```

The launcher refuses a path inside the repository, refuses `gyanichacha-913e9` and any cloud-dev
flag, checks free disk space, detects occupied ports, builds Functions, imports `current\` when it is
valid, and exports on graceful shutdown.

Exports contain synthetic Auth users (password hashes, custom claims) and Firestore data. Treat them
as sensitive even though they are synthetic: never commit, upload or share them.

### First start without an export

```bash
npm run firebase:emulators
```

No `--import` is passed; the suite starts empty and writes `current\` on exit.

### Start with the last valid export

```bash
npm run firebase:emulators
```

The launcher validates `current\`, makes a pre-start automatic snapshot and passes
`--import=<current>` plus `--export-on-exit=<current>`.

### Start clean deliberately

```bash
npm run firebase:emulators -- --fresh
```

`--fresh` skips the import but still exports on exit. It does **not** delete the previous export: a
valid `current\` is preserved as an automatic snapshot first. It never runs `firebase:reset` or
`firebase:seed`.

### Stop

Press `Ctrl+C` once and wait for `Export verified`. Do not close the terminal or kill the process
during the export. On Windows the console delivers Ctrl+C to the Firebase CLI as well; the launcher
waits for it to finish and validates the export.

**Unexpected shutdowns** (power loss, closing the terminal, `taskkill`) can lose every change made
since the last successful export. Run `npm run firebase:backup` at milestones.

## 4. Manual snapshots

With the suite running:

```bash
npm run firebase:backup
npm run firebase:backup -- --label before-large-edit
```

The command exports to a temporary directory, validates the metadata and required service files,
publishes a timestamped manual snapshot, and refreshes `current\` so an abrupt shutdown still
restarts from the captured state. A failed export is moved to `quarantine\` and never replaces the
previous good snapshot.

- Automatic snapshots are rotated: at most **five** are kept.
- Manual snapshots (including `--protect`) are never removed by rotation.
- Quarantined backups are never deleted automatically.
- Existing snapshot names are never overwritten.

Restore a snapshot into `current\` (suite stopped):

```bash
npm run firebase:restore
npm run firebase:restore -- --snapshot 2026-12-12T05-33-17-711Z-drill-manual
```

The restore preserves a valid `current\` as an automatic snapshot before replacing it.

### Invalid or corrupt export

If `current\` fails validation, the next start moves it to `quarantine\<timestamp>-invalid-export`,
restores the newest valid snapshot, and imports that. If no snapshot exists it starts clean and says
so. Nothing is deleted.

`npm run firebase:doctor` validates every snapshot as well. Corrupt snapshots are listed with the
reason, counted separately and skipped by restore; they are never deleted or silently treated as
good.

## 5. Commands reference

| Command                                   | Purpose                                                          |
| ----------------------------------------- | ---------------------------------------------------------------- |
| `npm run firebase:emulators`              | Build Functions, import, start, export on exit                   |
| `npm run firebase:emulators -- --fresh`   | Start empty (still exports; preserves the old export)            |
| `npm run firebase:emulators:fresh`        | Same as `--fresh`                                                |
| `npm run firebase:backup`                 | Validated manual snapshot from the running suite                 |
| `npm run firebase:restore`                | Put the newest valid snapshot into `current\`                    |
| `npm run firebase:doctor`                 | Read-only ports/project/Functions/persistence report             |
| `npm run admin:doctor -- --email <email>` | Read-only administrator identity/role/claim diagnostic           |
| `npm run admin:bootstrap -- ...`          | Promote one existing verified synthetic identity (emulator only) |
| `npm run firebase:seed`                   | Create/refresh synthetic data (idempotent, not a reset)          |
| `npm run firebase:reset -- --yes`         | Destructive in-memory reset (requires backup + explicit flag)    |
| `npm run test:firebase`                   | Isolated in-memory suite + 94 emulator tests                     |
| `npm run functions:build`                 | Compile `functions/src` to `functions/lib`                       |
| `npm run functions:typecheck`             | Strict TypeScript check for Functions                            |
| `npm run dev:local`                       | Start Next.js against the emulators                              |

## 6. Seed data

Seeding is deterministic and idempotent. Documents use fixed IDs and overwrite the same synthetic
records on every run. Seeding is **not** part of startup and never runs automatically.

### Demo accounts

All passwords are `DemoPass123!`. These are synthetic accounts for local emulators only.

| Role    | UID                | Email                          | Notes                    |
| ------- | ------------------ | ------------------------------ | ------------------------ |
| Admin   | `demo_admin_001`   | `admin@example.test`           | Custom claim `admin`     |
| Student | `demo_student_001` | `student@example.test`         | Linked to demo parent    |
| Student | `demo_student_002` | `student2@example.test`        | Unlinked                 |
| Parent  | `demo_parent_001`  | `parent@example.test`          | Active link to student 1 |
| Parent  | `demo_parent_002`  | `unlinked.parent@example.test` | No link                  |
| Teacher | `demo_teacher_001` | `teacher@example.test`         | Assigned to student 1    |

Privileged claims are assigned only through the Admin SDK in `scripts/seed-emulator.ts`. The seeded
administrator is role **`admin`**, not `super-admin`; only `admin:bootstrap` can grant `super-admin`.

### Curriculum data

- Board: CBSE.
- Classes: 6, 7 and 8.
- Subjects: Mathematics and Science.
- Languages: English and Hindi localized titles/descriptions.
- 7 curriculum documents: six published samples plus one private draft.
- 12 chapters and 24 topics with ordering, estimated minutes, difficulty and curriculum version
  `2026.1-demo`.
- 4 shared concepts with concept references on topics.
- 1 published question, 1 private answer key and 1 quiz.
- Synthetic accounts/profiles, an active parent link, a consent record, an entitlement, a
  leaderboard, a reward catalogue entry, XP/coin ledger samples, a notification, a platform setting
  and an audit record.

**Everything is development-only and not curriculum-verified.** Do not present it as real educational
content.

Total seeded Firestore documents: 71.

## 7. Reset (destructive, explicit)

```bash
npm run firebase:backup
npm run firebase:reset -- --yes
```

The script:

1. Refuses without the literal `--yes` argument.
2. Verifies `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true`.
3. Verifies the project is exactly `demo-gyanichacha`.
4. Verifies all emulator hosts are loopback.
5. Refuses `NODE_ENV=production` or `NEXT_PUBLIC_APP_ENV=production`.
6. Recursively deletes the seeded top-level collections.
7. Deletes demo Auth users with `demo_` UIDs or `@example.test` emails.

Saved exports are not modified by the reset; the next export overwrites `current\` with the cleared
state. Firebase Storage objects are **not** deleted. Clear them through the Emulator UI or add a
separate guarded storage-cleanup step if needed.

## 8. Isolated emulator tests

```bash
npm run test:firebase
```

This command:

1. Refuses to start if any emulator port is already open (usually the persistent suite).
2. Builds the Functions package.
3. Starts a fresh in-memory Auth, Firestore, Storage and Functions suite with `emulators:exec`
   (no import, no export).
4. Runs `vitest` with `vitest.firebase.config.mts`.
5. Shuts the emulators down.

Tests never read or write the persistent data directory. Stop the persistent suite first; the
preflight prints the occupied ports and PIDs so the conflict is explicit.

Observed result on 2026-12-12 (Phase 5B.1B): the latest full run finished **92 passed / 2 timeout
failures** out of 94 (long-running emulator tests exceeded their per-test timeouts under load; no
assertion failures). Targeted reruns on fresh isolated suites: curriculum file **10/10 passed**,
onboarding file **7/8 passed** (one test exceeded the default 30s timeout although all of its
callable calls completed; the same test passed in the combined run). See KNOWN_ISSUES #38.

Test files:

- `tests/firebase/firestore.rules.test.ts` — rules tests.
- `tests/firebase/storage.rules.test.ts` — Storage rules.
- `tests/firebase/consent.rules.test.ts` — guardian-managed access rules.
- `tests/firebase/functions.integration.test.ts` — callable functions.
- `tests/firebase/auth.integration.test.ts` — Auth flows.
- `tests/firebase/provisioning.integration.test.ts` — provisioning/consent.
- `tests/firebase/onboarding.integration.test.ts` — academic onboarding.
- `tests/firebase/dashboard.integration.test.ts` — personalized dashboards.
- `tests/firebase/curriculum.integration.test.ts` — curriculum callables.
- `tests/firebase/admin.integration.test.ts` — admin permissions/callables.
- `tests/firebase/emulator-guard.test.ts` — environment-safety tests.

Rules tests seed their own data through `withSecurityRulesDisabled` and clear Firestore/Storage
between tests. They do not depend on `firebase:seed`.

## 9. Daily workflow

```bash
# terminal 1
npm run firebase:emulators

# terminal 2 (first time or when you need synthetic data)
npm run firebase:seed
npm run dev:local

# before stopping, or before risky work
npm run firebase:backup -- --label <milestone>

# stop terminal 1 with Ctrl+C and wait for "Export verified"
```

Check state at any time:

```bash
npm run firebase:doctor
npm run admin:doctor -- --email admin@example.test
```

## 10. Troubleshooting

### Ports already in use

`npm run firebase:emulators` and `npm run test:firebase` both refuse to start. The message lists the
occupied ports and PIDs. Stop the other suite/process, or inspect it with:

```powershell
netstat -ano | findstr "4000 4400 8080 9099 9199 5001"
```

### Invalid export

Run `npm run firebase:doctor`. An invalid `current\` is quarantined on the next start and the newest
valid snapshot is restored. Corrupt snapshots are listed and skipped, never deleted. If the doctor
reports no valid snapshot, start with `--fresh`.

### Export failed or was interrupted

The launcher moves the failed `current\` to `quarantine\` and restores the last valid snapshot.
Restart and verify with `firebase:doctor`; do not delete the quarantine directory.

### Functions fail to load

`npm run firebase:emulators` builds Functions first. If it still fails, run
`npm run functions:build` manually and confirm `functions/lib/index.js` exists.

### Java errors

Run `java -version`. Install a supported JDK and restart the terminal. The Firestore emulator will
not start without Java.

### App shows a configuration error

Check `.env.local`:

- `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true`
- `NEXT_PUBLIC_APP_ENV=development`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-gyanichacha`

Restart `npm run dev:local` after changing environment variables.

### Seed or reset refuses to run

That is intentional. Check the project ID, emulator flag, `NEXT_PUBLIC_APP_ENV` and loopback hosts.
Reset additionally requires `--yes`.

## 11. Safety rules

- Never point these scripts at a production project.
- Never commit emulator exports, credentials or service-account files.
- Never seed real student data.
- Do not deploy functions or enable billing while working with the emulator suite.
- Take a backup before destructive or schema-changing experiments.
