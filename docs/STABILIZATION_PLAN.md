# Stabilization Plan — Phase 5B.1A (2026-12-12)

**Status (updated 2026-12-12, Phase 5B.1B):** The P0 persistence and admin-recovery items
(S-01–S-04, S-17, S-20) are **implemented and verified by a restart drill**; see
`docs/PHASE_05B1B_REPORT.md`. Role-aware journeys (S-05…S-10), interaction fixes (S-11…S-16) and
the remaining P2/P3 items are still plan-only. No Phase 5C, cloud deployment, billing,
authentication UI, curriculum content, AI or mobile work is authorized by this plan.

**Goal:** make the current emulator-first Phase 5B system reproducible and role-coherent before any
new feature work. The two structural problems are (1) emulator state loss destroying admin
identities, and (2) role-blind navigation that sends administrators into learner/parent flows.

## 1. Guardrails

- Do not advance the roadmap; Phase 5C remains unapproved.
- Do not weaken Firebase rules, callable authorization or environment guards to make a test pass.
- Never mix emulator identities with cloud Firestore; never use real student data.
- Keep secrets out of Git and the client; no service-account files in the repository.
- Check disk before heavy commands; do not run full builds/suites when free space is low.
- Stop and ask the owner before: changing the role/route matrix, changing rules semantics, running a
  destructive reset, committing, pushing, deploying or enabling billing.

## 2. Priority definitions

| Priority | Meaning                                                                        | Target                   |
| -------- | ------------------------------------------------------------------------------ | ------------------------ |
| **P0**   | Blocks reliable development or administrator access                            | First stabilization pass |
| **P1**   | Wrong-role journeys, permanent error states, misleading security-adjacent copy | Second pass              |
| **P2**   | Accessibility, diagnostics, documentation truth                                | Third pass               |
| **P3**   | Optional test isolation, automation                                            | After P0–P2              |

Severity labels follow `SYSTEM_AUDIT.md` (F-01…F-16).

## 3. Workstream 1 — Persistent emulator workflow (P0)

### 3.1 Target layout

Store data outside the repository so no Git rule can accidentally include it:

```text
D:\GyaniChacha\emulator-data\
  current\                         # --import and --export-on-exit target
    firebase-export-metadata.json
    auth_export\
    firestore_export\
    storage_export\
  snapshots\
    2026-12-12T10-30-00\           # copy of a known-good current
  quarantine\
    2026-12-12T11-05-00-corrupt\   # invalid data moved aside, never deleted
```

- `D:` is chosen by the owner; the path is **not** inside `C:\Users\MAYUR\Desktop\gyanichacha`.
- `.gitignore` already ignores `emulator-data/` and `firebase-export-*` for repo-relative paths; the
  external path is inherently out of Git. Confirm `git status` stays clean after every run.
- Exports contain synthetic Auth users (password hashes, custom claims) and Firestore data. Treat
  them as sensitive even though synthetic; never share, upload or commit them.

### 3.2 Proposed commands (implementation later)

```jsonc
// package.json (illustrative; not applied)
"emulators:persist": "node scripts/emulator-data.mjs start",
"emulators:fresh": "node scripts/emulator-data.mjs start --fresh",
"emulators:snapshot": "node scripts/emulator-data.mjs snapshot",
"emulators:restore": "node scripts/emulator-data.mjs restore",
"firebase:emulators": "firebase emulators:start --project demo-gyanichacha"
```

`scripts/emulator-data.mjs` would:

1. Ensure `D:\GyaniChacha\emulator-data` exists (create only the tooling directories).
2. Check free space (abort below a configurable threshold, recommended 2 GB).
3. Validate `current\firebase-export-metadata.json`; if invalid, move the directory to
   `quarantine\<timestamp>-corrupt\` and start without import (never auto-delete).
4. Run `npm run functions:build` (or spawn it) before starting the emulator.
5. Spawn `firebase emulators:start --project demo-gyanichacha
--import=D:/GyaniChacha/emulator-data/current
--export-on-exit=D:/GyaniChacha/emulator-data/current`.
6. On graceful exit, optionally create a timestamped snapshot and rotate old snapshots (keep 5).
7. `--fresh` skips `--import` but still exports on exit; it must not run `firebase:reset`.

Manual equivalents (today, without the script):

```powershell
# first run (no import yet)
firebase emulators:start --project demo-gyanichacha `
  --export-on-exit=D:/GyaniChacha/emulator-data/current

# subsequent runs
firebase emulators:start --project demo-gyanichacha `
  --import=D:/GyaniChacha/emulator-data/current `
  --export-on-exit=D:/GyaniChacha/emulator-data/current

# milestone snapshot while emulators are running
firebase emulators:export D:/GyaniChacha/emulator-data/current --force
```

### 3.3 Startup, restart and recovery

**Normal start**

1. `npm run functions:build` (or the launcher does it).
2. `npm run emulators:persist`.
3. Open `http://127.0.0.1:4000` and confirm the Auth user exists.
4. Start the app with `npm run dev:local`.

**After a workstation/emulator restart**

1. Start the persistent suite (imports `current`).
2. If the admin identity exists, re-run the idempotent bootstrap once:
   `npm run admin:bootstrap -- --email <same-synthetic-email> --role super-admin`.
3. If the `users/{uid}` document or role was lost but the Auth identity survived, bootstrap recreates
   it.
4. If the identity itself is absent (first run, corrupt import, or a legacy in-memory session), do
   **one** of:
   - use the seeded `admin@example.test` (role `admin`), or
   - register a synthetic identity, verify it through the Emulator UI, then bootstrap it once.
5. Sign out and back in in the browser to discard a stale session whose UID no longer exists.
6. Never repeatedly create new accounts to "fix" access; diagnose first with the doctor command
   (Workstream 2).

**Corruption / partial export**

1. Validate the metadata file and export subdirectories.
2. Move the invalid `current` to `quarantine`.
3. Restore the newest valid snapshot into `current` (or start fresh).
4. Seed only if the restored data is intentionally empty; seeding is idempotent and must not be used
   as a reset.
5. Record the incident in `KNOWN_ISSUES.md` if it affects the workflow.

**Disk safety**

- Check free space before start/export/snapshot; abort with a clear message under the threshold.
- Keep at most five snapshots; prune oldest only. Never prune `current`.
- Do not place the directory inside a synced folder (OneDrive) or a Git working tree.

### 3.4 No destructive reseed by default

- `firebase:seed` stays idempotent: it overwrites fixed synthetic documents/users and adds nothing
  destructive.
- `firebase:reset` remains the only destructive operation. In the implementation pass, require an
  explicit confirmation flag (for example `--yes`) and keep the existing emulator/project guard.
- Reset must be preceded by a snapshot; the runbook must state this.
- Do not run reset automatically from any start/test/dev script.

### 3.5 Isolated tests

- `npm run test:firebase` must continue to start a **fresh** emulator suite with no import and no
  export. It already uses `emulators:exec`; keep it that way.
- Tests hardcode ports 8080/9099/9199/5001, so the persistent suite must be stopped before running
  them (port conflict). Document this clearly.
- Do not point `test:firebase` at `D:\GyaniChacha\emulator-data`.
- Optional later improvement: a dedicated test config with separate ports; requires changing the
  hardcoded test hosts and is not part of the first pass.

### 3.6 Acceptance criteria

- [x] Admin identity, role and `users` document survive an emulator stop/start. (Verified
      2026-12-12: UID `svTHkuyE9mSLwy3J9eFrwUJ6QrYi`, `super-admin` role and claim preserved.)
- [x] A restart drill succeeds without creating a new account. (Verified 2026-12-12.)
- [x] No export enters the repository. (`git status` shows only source/doc changes; the data
      directory is external and the launcher refuses paths inside the working tree.)
- [x] A deliberately corrupted `current` directory is quarantined and the suite starts, without
      deleting data. (Verified: `quarantine/<timestamp>-invalid-export` + restore of the newest
      valid snapshot.)
- [x] The test suite still runs against a fresh, isolated emulator set. (Port guard refuses while
      the persistent suite is up; latest full run 92/94 with 2 timeout failures, targeted reruns
      curriculum 10/10 and onboarding 7/8 — see KNOWN_ISSUES #38.)
- [x] Disk usage stays within the snapshot-retention budget. (Automatic rotation keeps five;
      manual/protected/quarantined snapshots are never removed.)

## 4. Workstream 2 — Admin recovery and diagnostics (P0)

| ID   | Task                                                                                                                                                                                                     | Severity      | Acceptance                                                          |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ------------------------------------------------------------------- |
| S-01 | Add `scripts/admin-doctor.mjs` (read-only): reports emulator ports, Functions build presence, Auth user existence/verification, `users/{uid}` role, and `getAdminContext` outcome if callable reachable. | Medium (F-06) | Prints actionable state; writes nothing                             |
| S-02 | Bootstrap preflight: distinguish "emulators unreachable" from "identity missing"; include the exact recovery steps (seed/register/verify/bootstrap).                                                     | Medium (F-06) | Emulators-down run says so; no misleading account recreation advice |
| S-03 | Runbook in `ADMIN_SETUP.md`: persistence, restart drill, stale-session sign-out, role confusion (`admin` vs `super-admin`), functions build.                                                             | High (F-02)   | A new operator can recover without guesswork                        |
| S-04 | Keep bootstrap idempotent; never overwrite an existing non-admin learner doc to create an admin.                                                                                                         | Existing      | Re-run is safe; no escalation                                       |

## 5. Workstream 3 — Role-aware journeys (P0/P1)

| ID   | Task                                                                                                                                                                                                 | Severity          | Acceptance                                                                                      |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- | ----------------------------------------------------------------------------------------------- |
| S-05 | Add one `resolveHome(account, onboarding)` used after login/register/guard redirects.                                                                                                                | High (F-03)       | Learner → dashboard/onboarding; parent → parent; admin → admin; no `/account` default for staff |
| S-06 | Add an "Admin" link for admin roles on `/account` and/or header; add sign-out/switch on denied/guard panels.                                                                                         | High (F-03, F-05) | Admins can reach `/admin` without typing the URL; denied users can recover                      |
| S-07 | Admin shell: redirect unauthenticated users to `/admin/login` (or resolver), preserving intent.                                                                                                      | Medium (F-05)     | `/admin` → login → `/admin`                                                                     |
| S-08 | Filter admin nav by `context.permissions`; give editor/reviewer a content landing (or redirect to first allowed module) and hide Users/Audit/Overview they cannot use.                               | Medium (F-04)     | Editor/reviewer never land on an unauthorized page                                              |
| S-09 | Role-specific blocked states: distinguish "learner area", "parent/consent required", "staff role cannot use onboarding/dashboard", "read-only role". Remove `/parent`/`/onboarding` loops for staff. | Medium (F-10)     | No admin can enter a consent/onboarding loop                                                    |
| S-10 | Scope account provisioning panel by role: parent/student CTAs only for those intents; raw role display replaced with a clear role label.                                                             | Medium (F-03)     | Admin sees admin panel, not adult-learner copy                                                  |

## 6. Workstream 4 — Interaction correctness (P1/P2)

| ID   | Task                                                                                                                                                           | Severity      | Acceptance                                                               |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ------------------------------------------------------------------------ |
| S-11 | Fix `useAdminLoader` refetch loop (stable callback or drop the loader dependency).                                                                             | High (F-01)   | One request per mount; no repeated callable traffic                      |
| S-12 | Parent dashboard: render an error state with retry when loading fails; never leave the skeleton forever.                                                       | Medium (F-08) | Failure shows alert + retry; retry works                                 |
| S-13 | Verify page: handle `status === "error"` (message + sign-in/retry), not an endless "redirecting".                                                              | Low (F-11)    | Error is visible and recoverable                                         |
| S-14 | Update obsolete copy in `messages/en.json` + `messages/hi.json` (onboarding, parents, dashboard, FAQ, status) and `config/features.ts` comment/status wording. | Medium (F-09) | Public/auth copy matches emulator-only reality; parity test passes       |
| S-15 | Admin views: add retry where a load error is shown; add a short "read-only role" note when `content.write` is absent.                                          | Low (F-15)    | Errors are recoverable; read-only state is explained                     |
| S-16 | Accessibility: mobile nav and admin drawer focus trap/Escape/inert background; `aria-label` on collapsed admin links.                                          | Low (F-12)    | Keyboard-only navigation works in both menus; collapsed links have names |
| S-17 | Make `firebase:emulators`/persistent launcher build Functions first.                                                                                           | Medium (F-07) | Fresh clone starts with working callables                                |

## 7. Workstream 5 — Rules and documentation consistency (P2/P3)

| ID   | Task                                                                                                                                                                                                         | Severity    | Acceptance                                                                              |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- | --------------------------------------------------------------------------------------- |
| S-18 | Decide rules semantics for `super-admin`/`editor`/`reviewer`: either extend `isAdmin()` (with tests) or document that admin collections are callable-only and keep rules unchanged. **Do not weaken rules.** | Low (F-13)  | Decision recorded in `DECISIONS.md`; rules tests updated or explicit callable-only note |
| S-19 | Align version metadata (`package.json` 0.1.0 vs `CHANGELOG` 0.10.0) and refresh stale test counts/phase status in `EMULATOR_GUIDE.md`/`ROADMAP.md`.                                                          | Low (F-14)  | One authoritative version and current counts                                            |
| S-20 | Document persistence in `EMULATOR_GUIDE.md` (replace "data is in memory" section).                                                                                                                           | High (F-02) | Guide describes the actual persistent workflow                                          |

## 8. Recommended sequence

1. **P0a — Persistence foundation:** S-17, S-20, persistence launcher/scripts, corruption handling,
   restart drill. (No app code.)
2. **P0b — Admin recovery:** S-01…S-04; run the drill on the persisted dataset.
3. **P0c — Role routing:** S-05…S-07 and S-10; then S-08/S-09.
4. **P1 — Interaction correctness:** S-11…S-15.
5. **P2/P3 — Accessibility, rules decision, docs, optional test isolation.**

Each step ends with lint/typecheck/unit tests; emulator tests only when the persistent suite is
stopped; build only after a disk check. Do not batch heavy runs.

## 9. Test plan

- **Unit:** `resolveHome` matrix (role × provisioning × onboarding), permission→nav filtering,
  copy parity, role-specific blocked-state selection.
- **Emulator:** existing 94-test suite must stay green (run after stopping the persistent suite).
  Add a bootstrap-on-persisted-identity integration case if practical; otherwise keep a manual drill
  checklist because cross-restart state is outside `emulators:exec`.
- **Browser/manual:**
  - Super-admin restart drill: bootstrap → stop → start → sign out/in → admin loads without
    recreating accounts.
  - Adult learner returning: login → dashboard; incomplete → onboarding.
  - Parent returning: login → parent; consent states still gate the learner dashboard.
  - Editor: login → content module, no unauthorized pages, no learner loops.
  - Denied/stale session: sign-out/switch path works.
  - Corrupt-data drill: quarantine + fresh start + restore.
- **Do not** run full builds/suites when disk is low; report blockers instead of suppressing errors.

## 10. Out of scope

- Phase 5C (chapters/topics/resources), publishing workflow, assessments, gamification, payments,
  AI, Flutter, cloud deployment, Blaze billing, App Check enforcement, real guardian verification,
  legal review, UI redesign, React Bits/Motion, commits/pushes.

## 11. Owner decisions required

| #   | Decision                                                                                      | Recommendation                            |
| --- | --------------------------------------------------------------------------------------------- | ----------------------------------------- |
| 1   | Approve `D:\GyaniChacha\emulator-data` + new scripts/commands                                 | Approve                                   |
| 2   | Approve the role→home matrix (learner → dashboard/onboarding, parent → parent, admin → admin) | Approve                                   |
| 3   | Approve editor/reviewer landing behaviour (content module vs read-only overview)              | Choose one before S-08                    |
| 4   | Rules role semantics (extend `isAdmin()` vs callable-only)                                    | Defer to 5C; document now                 |
| 5   | Copy tone for public pages (emulator-only vs public availability)                             | Keep honest "development preview" wording |
| 6   | When to run full validation/build and any cloud spike                                         | After P0, disk permitting                 |

## 12. Definition of done for stabilization

- Admin identity and role survive restarts; recovery needs no account recreation.
- No role is sent into another role's flow; no consent/onboarding loops for staff.
- Admin overview loads once; parent/verify error states are recoverable.
- Public/auth copy matches the implemented system.
- Persistent data is outside Git, snapshotted, validated and documented.
- Lint, typecheck and unit tests pass; emulator tests pass when run; build passes when run.
- `docs/PROGRESS.md`, `docs/HANDOVER.md`, `docs/KNOWN_ISSUES.md` and `docs/EMULATOR_GUIDE.md`
  reflect the true state; no cloud resource or commit is created without approval.
