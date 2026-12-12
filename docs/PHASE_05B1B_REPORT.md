# Phase 5B.1B — Persistent Emulator Storage & Administrator Recovery

**Date:** 2026-12-12
**Status:** Complete (stabilization only)
**Approved scope:** audit findings **F-02**, **F-06**, **F-07** from `docs/SYSTEM_AUDIT.md`
**Outcome:** Emulator state persists outside Git; administrators can be diagnosed and recovered
without recreating accounts. No roadmap advancement, cloud resource, deployment, billing, commit
or push.

## 1. Why this phase existed

The Phase 5B.1A audit found that stopping the emulator suite destroyed administrator identities,
roles, `users` documents and curriculum records, and that the bootstrap CLI reported a missing
identity and an unreachable emulator with the same message. A fresh clone also started without
compiled Functions, so callables failed. Phase 5B.1B fixes exactly those three findings.

## 2. Scope boundaries

- Only F-02 (emulator state loss), F-06 (ambiguous bootstrap failure) and F-07 (Functions not built
  before start) were approved.
- F-15 (admin retry states), role-aware routing (F-03/F-04/F-05/F-10), copy/interaction fixes and
  rules changes were **not** touched.
- No live Firebase project was created or configured, no billing was enabled, nothing was deployed,
  no real student data was used, no rules were weakened, and no commit or push was made.
- `firebase:reset` was made safer (explicit `--yes`) but was never run during this phase.

## 3. What changed

### 3.1 Persistent emulator launcher

| File                                    | Purpose                                                                                                                                                       |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/lib/emulator-data.mjs`         | Path resolution, project lock, disk check, port/PID detection, export validation, snapshot create/list/rotate, quarantine, restore, Functions build freshness |
| `scripts/emulator-data.mjs`             | CLI: `start` (with `--fresh`), `backup --label`, `restore --snapshot`, `doctor`                                                                               |
| `scripts/check-test-ports.mjs`          | Refuses `test:firebase` while emulator ports are occupied                                                                                                     |
| `scripts/reset-emulator.ts`             | Now requires explicit `--yes`; states that saved exports are untouched                                                                                        |
| `package.json`                          | New/renamed scripts (below)                                                                                                                                   |
| `.env.example`, `.env.emulator.example` | Document `GYANICHACHA_EMULATOR_DATA_DIR` and `GYANICHACHA_EMULATOR_MIN_FREE_MB`                                                                               |

**Data layout (default `D:\GyaniChacha\emulator-data`):**

```text
current\      # validated import source and --export-on-exit target
snapshots\    # timestamped automatic and manual exports
quarantine\   # invalid/failed exports, never deleted
```

Startup sequence:

1. Resolve the data root, refuse paths inside the Git working tree, and lock the project to
   `demo-gyanichacha` (cloud-dev flags are refused).
2. Check free disk space (`GYANICHACHA_EMULATOR_MIN_FREE_MB`, default 2048).
3. Detect occupied emulator ports and print the owning PIDs instead of starting a second suite.
4. Build Cloud Functions before startup.
5. Validate `current/`. Invalid data is moved to `quarantine/<timestamp>-invalid-export`; the newest
   valid snapshot is restored. An empty `current/` is a clean first start, not corruption.
6. Take a pre-start automatic snapshot when a valid export is about to be used.
7. Start the suite with `--import` (when valid) and `--export-on-exit`, locked to the demo project.
8. On exit, validate the export; on failure preserve the last good backup and quarantine the failed
   output.

Startup never seeds, resets or auto-promotes anyone.

### 3.2 Snapshots and recovery

- Manual snapshots: `npm run firebase:backup [-- --label <text>]` exports from the running suite to
  a temporary directory, validates metadata and required service files, then publishes a timestamped
  snapshot. A failed export never replaces the previous good snapshot.
- Automatic snapshots rotate to a maximum of **five** and only `kind: "auto"` entries are removed.
  Manual, protected and quarantined snapshots are never deleted.
- Restore: `npm run firebase:restore [-- --snapshot <name>]` preserves a valid `current/` as an
  automatic snapshot before replacing it.
- Unexpected shutdown (power loss, closed terminal, `taskkill`) can lose every change since the last
  successful export. This is documented and manual backups are recommended at milestones.

### 3.3 Administrator diagnostics and recovery

| File                               | Purpose                                                                                                           |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `scripts/lib/admin-diagnostics.ts` | Connectivity probes, error classification, Functions readiness, precise failure categories                        |
| `scripts/bootstrap-admin.ts`       | Preflight, verified/active/role-conflict refusal, idempotent write, claim verification, permission-error handling |
| `scripts/admin-doctor.ts`          | Read-only identity/doc/role/status/claim report with mismatches, no secrets                                       |

The bootstrap now distinguishes: Auth emulator unavailable, Firestore unavailable, Functions build
missing, Functions not serving, wrong project/env, identity missing, unverified email, invalid role,
learner/parent conflict, inactive account, claim/doc mismatch and permission-update failure. A
connectivity failure is never reported as "user not found".

`admin:doctor` reports project/emulator endpoints, connectivity, Functions build + port, identity and
UID, verification/disabled state, custom claim, `users/{uid}` presence plus stored role/kind/status,
and a verdict with actionable mismatches. It prints no passwords or tokens and writes nothing.

### 3.4 Commands

```bash
npm run firebase:emulators              # build, import, start, export on exit
npm run firebase:emulators -- --fresh   # start empty, preserve the old export as a snapshot
npm run firebase:emulators:fresh        # same as --fresh
npm run firebase:backup [-- --label x]  # validated manual snapshot
npm run firebase:restore [-- --snapshot x]
npm run firebase:doctor                 # read-only persistence/port/build report
npm run admin:doctor -- --email <email> # read-only admin identity/role/claim report
npm run admin:bootstrap -- --email <email> --role <role>
npm run test:firebase                   # isolated suite; refuses while persistent ports are used
npm run firebase:reset -- --yes         # destructive reset, explicit flag only
```

## 4. Verification drill (2026-12-12)

Environment: Windows 11, Node 24.15.0, Java 22.0.1, `firebase-tools` 15.39.0, demo project
`demo-gyanichacha`, data root `D:\GyaniChacha\emulator-data` (~37 GB free).

| Step                              | Result                                                                                                                                                                                                      |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `firebase:doctor` with no data    | Clean first start; Functions build present; no ports open; verdict ready                                                                                                                                    |
| First persistent start            | Built Functions, created layout, started empty, all six ports ready                                                                                                                                         |
| `admin:bootstrap` with suite down | Exit 1: "Authentication Emulator unavailable … This is not a missing-user error"                                                                                                                            |
| Synthetic identity                | `drill.admin@example.test`, UID `svTHkuyE9mSLwy3J9eFrwUJ6QrYi`, verified                                                                                                                                    |
| `admin:doctor` before bootstrap   | Identity found; `users` MISSING; claim none; verdict NOT READY (exit 1)                                                                                                                                     |
| Bootstrap                         | Promoted to `super-admin`; doctor then READY with matching claim and stored role                                                                                                                            |
| Bootstrap re-run                  | Idempotent, exit 0, no duplicate or conflict                                                                                                                                                                |
| Curriculum record                 | `boards/drill_board_5b1b` (`code: DRILL`, `status: draft`)                                                                                                                                                  |
| Manual backup                     | `2026-12-12T05-33-17-711Z-drill-manual`; doctor showed 1 manual snapshot                                                                                                                                    |
| Stop / restart                    | Suite imported `current/`; UID, role, claim, `users` doc and board record preserved                                                                                                                         |
| Corrupt metadata                  | `current/firebase-export-metadata.json` corrupted; next start quarantined it as `2026-12-12T05-35-04-946Z-invalid-export`, restored `2026-12-12T05-33-51-858Z-prestart-auto`, data preserved                |
| Learner conversion                | Bootstrap refused an `adult-learner` account (exit 1) without writing                                                                                                                                       |
| Live project                      | Bootstrap refused `gyanichacha-913e9` with the demo-only message (exit 1)                                                                                                                                   |
| Data dir inside repo              | Launcher refused `C:\Users\MAYUR\Desktop\gyanichacha\emulator-data` (exit 1)                                                                                                                                |
| Tests with suite running          | `test:firebase` refused, listing ports and PIDs; no persistent import/export                                                                                                                                |
| Tests with suite stopped          | Isolated suite started fresh; latest full run 92 passed / 2 timeout failures (0 assertion failures). Targeted reruns: curriculum 10/10; onboarding 7/8 (one 30s default-timeout flake, all calls completed) |

The drill used `firebase:backup` (an explicit `emulators:export`) to persist state before stopping
the process. Automated delivery of a console `Ctrl+C` to a background process on Windows is not
reliable; the `--export-on-exit` path is configured and documented but operators should stop with
`Ctrl+C` and wait for the export, as the guide states.

### Resume verification (second pass, 2026-12-12)

After an interruption, the inherited implementation was re-inspected (`git status`/diff, scripts,
data directory) rather than rewritten. Only two small fixes were added: the Functions probe in
`admin:doctor`/bootstrap now calls the real `healthCheck` callable with brief retries (a TCP check
false-negatived during cold-start), and `firebase:doctor` lists corrupt snapshots explicitly.
Re-verified end-to-end on the persisted dataset:

- `admin:doctor` → READY (healthCheck ok after retry fix).
- Client sign-in with the persisted synthetic super-admin succeeded both before and after a
  stop/restart: UID `svTHkuyE9mSLwy3J9eFrwUJ6QrYi`, fresh ID token claim `role=super-admin`.
- `boards/drill_board_5b1b` (`DRILL`, `draft`) preserved across the restart.
- `firebase:backup -- --label resume-check` created a verified manual snapshot and refreshed
  `current/`; an externally sent Windows `SIGINT` then stopped the suite **without**
  `--export-on-exit` (expected Windows semantics), and the restart imported the backed-up state.
- Targeted emulator reruns: curriculum 10/10; onboarding 7/8 (one marginal 30s timeout — see §6).

## 5. Validation results

| Command                   | Result | Notes                                                                             |
| ------------------------- | ------ | --------------------------------------------------------------------------------- |
| `npm run lint`            | Passed | ESLint 10, no errors                                                              |
| `npm run typecheck`       | Passed | Root + Functions strict TypeScript                                                |
| `npm run test`            | Passed | 10 files, 93 tests                                                                |
| `npm run test:firebase`   | 92/94  | 2 timeout failures, 0 assertion failures (see §6); port guard verified separately |
| `npm run build`           | Passed | Next.js 16.5.1, 95 static pages                                                   |
| `npm run firebase:doctor` | Passed | Clean start, invalid-export quarantine, snapshot counts                           |
| `npm run admin:doctor`    | Passed | READY/NOT READY, connectivity vs identity separated                               |

Disk check: C ≈ 67.9 GB free, D ≈ 39.2 GB free before the build; no low-space failures.

## 6. Known limitations

- **Graceful-shutdown automation:** `--export-on-exit` runs when the Firebase CLI receives a normal
  shutdown (interactive `Ctrl+C`). A hard kill, `taskkill`, or an externally sent `SIGINT` on Windows
  terminates the launcher without the export (verified experimentally 2026-12-12: `process.kill`
  SIGINT closed the ports with no export; the preceding `firebase:backup` snapshot preserved state
  and the restart imported it). A hard kill can lose changes since the last export; the pre-start
  automatic snapshot from the previous run is the fallback. Use `firebase:backup` at milestones.
- **Emulator integration-test timeouts (KNOWN_ISSUES #38):** the latest full `test:firebase` run
  finished 92/94 with two timeout failures and no assertion failures. Targeted reruns: curriculum
  10/10 passed; onboarding 7/8 (one test exceeded the default 30s timeout although all its calls
  completed; it passed at 27.9s in the combined run). Phase 5B.1B changed no `functions/` or
  `tests/` code, so this is a pre-existing environment/timing sensitivity, not a 5B.1B regression.
  Do not report the suite as fully green until a clean 94/94 run is observed.
- **Persistent vs isolated ports:** both use the standard ports. The port guard turns the conflict
  into an explicit instruction instead of a cryptic failure; stop the persistent suite before tests.
- **F-15 and role-routing findings remain open.** Admin retry states, role-aware post-login routing
  and staff consent-loop fixes were not in the approved scope.
- **Snapshot retention is command-level, not storage-lifecycle managed.** Five automatic snapshots is
  a policy in the launcher, not an OS-level quota.
- **No encryption at rest** beyond the operating system's disk protection. Exports contain synthetic
  password hashes and claims; treat them as sensitive.
- **Live Firebase remains untouched:** no rules/indexes/functions/hosting deployment, no Blaze
  billing, no Admin SDK credentials for the live project.

## 7. Files changed

```text
scripts/lib/emulator-data.mjs        new
scripts/emulator-data.mjs            new
scripts/check-test-ports.mjs         new
scripts/lib/admin-diagnostics.ts     new
scripts/admin-doctor.ts              new
scripts/bootstrap-admin.ts           modified
scripts/reset-emulator.ts            modified
package.json                         modified (scripts)
.env.example                         modified (documented vars)
.env.emulator.example                modified (documented vars)
docs/EMULATOR_GUIDE.md               rewritten persistence/commands/runbook
docs/ADMIN_SETUP.md                  rewritten doctor/recovery/runbook
docs/FIREBASE_SETUP.md               updated commands/tree/limitations
docs/KNOWN_ISSUES.md                 F-02/F-06/F-07 resolved, port guard, tracker
docs/PROGRESS.md                     Phase 5B.1B section + validation rows
docs/HANDOVER.md                     Phase 5B.1B status and day-to-day commands
docs/STABILIZATION_PLAN.md           implementation status + acceptance evidence
docs/PROJECT_CONTEXT.md              persistence statement
docs/DECISIONS.md                    ADR-033
docs/PHASE_05B1B_REPORT.md           this report
```

Uncommitted by design; the owner handles Git.

## 8. Next steps (need owner approval)

1. Review this report and decide whether to commit the 5A/5B/5B.1B working tree.
2. Approve the next stabilization batch: role-aware routing (F-03/F-04/F-05/F-10), admin retry states
   (F-15), parent/verify error states and accessibility items.
3. Keep daily work on the persistent suite; only start new feature work (5C) after explicit approval.
4. Do not deploy, enable billing or point any script at the live project without a separate approved
   phase.
