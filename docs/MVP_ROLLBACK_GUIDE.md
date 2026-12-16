# MVP Rollback Guide (Phase 6.1)

This release changes runtime/hosting only — no schema migrations, no data
migrations, no rules/index deploys. Rollback therefore never touches
Firestore/Auth data.

## If the Render deploy is unhealthy

1. **Immediate:** Render Dashboard → service → Deploys → previous deploy →
   **Rollback**. Traffic returns to the last known-good build.
2. **Or redeploy a known commit:** set the service to the previous Git
   commit (or revert the release commit) and trigger deploy. Build/start
   commands are unchanged by this phase:
   `npm ci && npm --prefix functions ci && npm run build:hosted` /
   `npm run start:hosted`.
3. **Disable public access quickly:** suspend the service in Render
   (Settings → Suspend) — the site stops serving while you investigate.
   Firebase Auth users/memberships are unaffected.

## If bad configuration was deployed

- Wrong env values: fix in Render Environment (remember `NEXT_PUBLIC_*`
  changes need a **rebuild/redeploy** to take effect) and redeploy.
- Wrong/compromised service-account key: delete the key in Google Cloud
  IAM immediately (runtime fails closed), create a replacement key,
  update the Render secret file, redeploy, verify `/api/health` + a
  signed-in backend call.
- Accidental emulator flags: the launcher refuses to start; remove the
  offending variables and redeploy.

## Data safety notes

- No rollback step deletes or rewrites Firestore/Auth data.
- Demo content created after launch lives in the real project; rolling
  back hosting does not remove it (use CMS unpublish/archive instead,
  through the admin UI, if demo content must be withdrawn).
- Emulator data is local-only and untouched by hosting rollback
  (snapshots under `D:\GyaniChacha\emulator-data`).

## Verification after rollback

1. `GET /api/health` → 200.
2. Landing page + one preview load.
3. Super Admin sign-in → `/admin` loads.
4. One backend call with a tester token succeeds (e.g. dashboard loads).
