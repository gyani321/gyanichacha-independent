# MVP Environment Variables (Hosted Spark, Phase 6.1)

Template: `.env.hosted.example` (placeholders only). Actual variable names
below are those read by `src/lib/firebase/config.ts`, `admin-core.ts`,
`scripts/hosted-server.mjs`, and `functions/src/config/env.ts`.

## Build-time AND runtime (public web config — inlined by Next.js)

These must be present **during `next build`** (Render sets them for both
build and runtime when defined as environment variables):

| Variable | Value / notes |
| --- | --- |
| `NEXT_PUBLIC_APP_ENV` | `staging` (hosted pilot; locked to gyanichacha-913e9; `production` is rejected for this project by design) |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Web apiKey from Firebase Console → Project settings → Your apps → Web app |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | `gyanichacha-913e9.firebaseapp.com` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | `gyanichacha-913e9` (pinned) |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Bucket name from Console (identity only; uploads stay disabled on Spark) |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | From web app config |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | From web app config |
| `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` | Optional; Analytics stays disabled pending privacy review |
| `NEXT_PUBLIC_USE_FIREBASE_EMULATORS` | `false` (enforced) |
| `NEXT_PUBLIC_FIREBASE_CLOUD_DEV` | `false` (local-dev only mode; enforced off hosted) |
| `NEXT_PUBLIC_FIREBASE_FUNCTIONS_DEPLOYED` | `false` (Spark Next transport; launcher fails if `true`) |
| `NEXT_PUBLIC_FIREBASE_STORAGE_DEPLOYED` | `false` (launcher fails if `true`) |
| `NEXT_PUBLIC_FIREBASE_APPCHECK_SITE_KEY` | Optional; App Check unenforced |
| `NEXT_PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN` | `false` (debug tokens are dev-only and self-disable outside development) |

## Runtime-only (server secrets — never NEXT_PUBLIC_, never in Git)

| Variable | Notes |
| --- | --- |
| `GOOGLE_APPLICATION_CREDENTIALS` | **Preferred:** `/etc/secrets/firebase-admin.json` (Render secret file, dedicated SA) |
| `FIREBASE_ADMIN_CLIENT_EMAIL` + `FIREBASE_ADMIN_PRIVATE_KEY` | Alternative mechanism (both or neither; PEM with literal `\n` escapes). Prefer the secret file. |
| `PORT` | Set by Render automatically; launcher defaults to 10000 locally |

## Enforced by `scripts/hosted-server.mjs` (set by the launcher itself)

`FIREBASE_ADMIN_PROJECT_ID=gyanichacha-913e9`, `GCLOUD_PROJECT=gyanichacha-913e9`,
`GYANICHACHA_CLOUD_STAGING_ENABLED=true`, `GYANICHACHA_SPARK_BACKEND=true`.
The launcher fails closed if: app env ≠ staging, project ≠ pinned, any
emulator flag/host present, required public values missing, deployed-flag
claims made, credentials partial/missing, or `functions/lib` not built.

## Prohibited hosted

Any `*_EMULATOR_HOST`, `FUNCTIONS_EMULATOR`, `FIREBASE_EMULATOR_HUB`,
owner ADC files copied from a personal machine, service-account JSON in
Git, secrets with the `NEXT_PUBLIC_` prefix.
