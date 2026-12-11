# Emulator Guide

**Status:** Firebase Emulator Suite implemented and exercised on Windows with Java 22. No cloud
services are used.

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

All services use the same demo project ID: `demo-gyanichacha`.

## 3. Start the suite

```bash
npm run firebase:emulators
```

Open the Emulator UI at <http://127.0.0.1:4000>. The functions emulator loads
`functions/lib/index.js`; run `npm run functions:build` after changing function source if hot reload
is not picked up.

In a second terminal:

```bash
npm run firebase:seed
```

## 4. Seed data

Seeding is deterministic and idempotent. Documents use fixed IDs and overwrite the same synthetic
records on every run.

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

Privileged claims are assigned only through the Admin SDK in `scripts/seed-emulator.ts`.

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

## 5. Reset

```bash
npm run firebase:reset
```

The script:

1. Verifies `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true`.
2. Verifies the project is exactly `demo-gyanichacha`.
3. Verifies all emulator hosts are loopback.
4. Refuses `NODE_ENV=production` or `NEXT_PUBLIC_APP_ENV=production`.
5. Recursively deletes the seeded top-level collections.
6. Deletes demo Auth users with `demo_` UIDs or `@example.test` emails.

Firebase Storage objects are **not** deleted by this script. Clear them through the Emulator UI or
add a separate, guarded storage-cleanup step if needed.

## 6. Persistence

Emulator data is in memory. It is lost when the suite stops. No `--export-on-exit` or `--import`
configuration is enabled. Start the suite and run the seed script for every fresh session.

Do not add persisted emulator exports to Git.

## 7. Run emulator tests

```bash
npm run test:firebase
```

This command:

1. Builds the Functions package.
2. Starts Auth, Firestore, Storage and Functions with `firebase emulators:exec`.
3. Runs `vitest` with `vitest.firebase.config.mts`.
4. Shuts the emulators down and restores the terminal.

Observed result on 2026-12-10: **4 test files, 36 tests passed.**

Test files:

- `tests/firebase/firestore.rules.test.ts` — 19 rules tests.
- `tests/firebase/storage.rules.test.ts` — 9 rules tests.
- `tests/firebase/functions.integration.test.ts` — 3 callable-function tests.
- `tests/firebase/emulator-guard.test.ts` — 5 environment-safety tests.

Rules tests seed their own data through `withSecurityRulesDisabled` and clear Firestore/Storage
between tests. They do not depend on `firebase:seed`.

## 8. Commands reference

| Command                       | Purpose                                    |
| ----------------------------- | ------------------------------------------ |
| `npm run firebase:emulators`  | Start the local suite and UI               |
| `npm run firebase:seed`       | Create/refresh synthetic data              |
| `npm run firebase:reset`      | Remove synthetic Firestore/Auth data       |
| `npm run test:firebase`       | Build functions and run emulator tests     |
| `npm run functions:build`     | Compile `functions/src` to `functions/lib` |
| `npm run functions:typecheck` | Strict TypeScript check for functions      |

## 9. Troubleshooting

### Port already in use

Stop the conflicting process or change the port in `firebase.json` and keep
`src/lib/firebase/emulators.ts` in sync. The app reads the same constants.

### Port 3000 is occupied

The Next.js development server may choose 3001. This only affects the app URL, not Firebase.

### Java errors

Run `java -version`. Install a supported JDK and restart the terminal. The Firestore emulator will
not start without Java.

### Functions fail to load

Run:

```bash
npm run functions:build
```

Confirm `functions/lib/index.js` exists and `firebase.json` points at `functions`.

### App shows a configuration error

Check `.env.local`:

- `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true`
- `NEXT_PUBLIC_APP_ENV=development`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-gyanichacha`

Restart `npm run dev` after changing environment variables.

### Seed or reset refuses to run

That is intentional. Check the project ID, emulator flag, `NEXT_PUBLIC_APP_ENV` and loopback hosts.
The scripts are designed to fail rather than touch a non-demo environment.

## 10. Safety rules

- Never point these scripts at a production project.
- Never commit emulator exports, credentials or service-account files.
- Never seed real student data.
- Do not deploy functions or enable billing while working with the emulator suite.
