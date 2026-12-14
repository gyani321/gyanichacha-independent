# Backend Transport Guide — Phase 5J.1

One frontend interface (`callBackend(name, args)` in `src/lib/firebase/callable-transport.ts`), three transports, zero silent fallback.

| Mode | How selected | Wire | Auth |
|---|---|---|---|
| Local emulator | `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true` (`npm run dev:local`) | `httpsCallable` → Functions emulator `:5001/asia-south1` | Emulator tokens; synthetic accounts |
| Cloud Spark (Next API) | cloud-dev/cloud without deployed flag (`npm run dev:cloud`) | `POST /api/backend/<name>` `{data}` → `{result}` / `{error:{status,message}}` | Real ID token, force-refreshed per call; verified server-side with Admin SDK; handlers re-check staging membership |
| Future Blaze (Functions) | `NEXT_PUBLIC_FIREBASE_FUNCTIONS_DEPLOYED=true` **after** verified deploy | `httpsCallable` → deployed Functions (asia-south1) | Real ID token verified by platform |

## Rules

- Transport derives from `getFirebaseCapabilities()` (locked mode + explicit flags). Components must not guess or fall back (e.g. never "try API, then emulator").
- Errors: emulator/Functions path throws Firebase callable errors unchanged; Next path throws `BackendCallableError` with `code = functions/<status>` so existing `accountErrorCode()` handling works identically.
- Every enabled operation has a real handler: the route rejects unknown names (404) and storage-dependent names on Spark (failed-precondition) before invocation. `capabilities.storage` gates upload UI separately.
- Adding a callable: implement once in `functions/src` (+ export in `functions/src/index.ts`), rebuild (`npm run functions:build`), regenerate inventory (`npm run functions:inventory`). It automatically works on all three transports — unless storage-dependent, in which case add it to `STORAGE_DEPENDENT_CALLABLES` in `src/server/backend-guard.ts`.

## Startup

```bash
# Local (unchanged): terminal 1 emulators, terminal 2 app
npm run firebase:emulators
npm run dev:local

# Cloud Spark (no emulators): builds shared handlers, starts Next (frontend + /api/backend/*)
npm run dev:cloud        # requires ADC — see CLOUD_ADMIN_SDK_SETUP.md
```

## Parity testing

Same handler + same schemas on every transport. Automated parity evidence: emulator integration suite (direct callable transport), route probe (Next transport, emulator-backed), unit tests for transport error mapping and capability selection (`tests/config/spark-backend.test.ts`).
