# Cloud Auth Setup — Readiness & Owner Console Checklist (Phase 5B.1F)

**Status:** Prepared only. No providers were enabled, no emails sent, no cloud accounts created.
Emulator behavior is fully tested (94-test suite + browser drives); cloud differences below are
reviewed, not yet exercised.

## 1. Current implementation (reviewed)

- Client auth service (`src/services/auth/`): register (email/password + optional display name,
  verification send), login, Google popup, resend (60s cooldown), password reset (generic
  anti-enumeration response), logout, session persistence per remember-me.
- **Cloud restriction (intentional):** credential operations call
  `assertEmulatorAuthAvailable()` and refuse outside emulator mode with a clear notice. Staging
  auth requires a reviewed change to this gate for staging builds — deliberately **not** done in
  5B.1F (Task 3: do not remove cloud mutation restrictions).
- Resolver/routing (`resolve-home.ts`) is mode-agnostic and works unchanged in cloud mode.
- `app:MISSING / auth:VALID` in emulator callable logs means: App Check token absent (expected
  in emulator — App Check is a no-op there) while the Auth ID token verified. In cloud staging
  with monitoring enabled, `app:VALID` is expected from the real web app; `app:MISSING` from a
  browser client would indicate App Check is not initialized on that client.

## 2. Emulator → cloud differences to design for

| Area               | Emulator                                        | Cloud staging (must handle)                                                                              |
| ------------------ | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Verification email | Fake; link opened from Emulator UI              | Real email delivery; template + action URL must point at the staging site; domain must be authorized     |
| Password reset     | Fake link in Emulator UI                        | Real email; same template/action considerations                                                          |
| Google sign-in     | Fake account chooser                            | Real OAuth client (Firebase auto-creates); requires authorized domain + support email                    |
| Session            | Persists across emulator restarts via exports   | Persists in browser storage; revocation on disable/withdrawal is server-side (future work, KNOWN_ISSUES) |
| Error codes        | Same taxonomy, emulator wording differs         | Quota/rate-limit errors possible; UI already maps generically                                            |
| Email enumeration  | Present in both (Firebase-inherent; documented) | Same; reset stays anti-enumeration                                                                       |

## 3. Environment-aware messaging (implemented in 5B.1F)

- Verify page: the emulator-specific note (“open the link from the Emulator UI”) now renders
  **only in emulator mode**; cloud modes show just the sent-to confirmation.
- `DevEnvironmentNotice` already switches copy by mode (synthetic-test notice in emulator;
  “cloud auth disabled in this build” notice in cloud modes). No emulator instructions leak
  into cloud-facing pages from these components.

## 4. Owner Console checklist (do not skip; nothing here was changed in 5B.1F)

Firebase Console → project `gyanichacha-913e9` → Authentication:

- [ ] Sign-in method: **Email/Password** enabled (with email-link sign-in OFF unless separately reviewed).
- [ ] Sign-in method: **Google** enabled; Web SDK configuration present; support email set to a monitored owner address.
- [ ] Settings → Authorized domains: `localhost` (present), staging domain when provisioned; **no** wildcards.
- [ ] Templates → Email address verification: action URL set to the staging site’s verify handling
      (continue URL), sender/display name reviewed; avoid default `firebaseapp.com` action domain if a custom domain is used.
- [ ] Templates → Password reset: same action-URL review.
- [ ] Settings → User actions: email enumeration protection reviewed (enable if not already; note login UX trade-offs).
- [ ] Confirm test accounts to be used are adult owner/tester accounts only — **no real child accounts** (see security checklist).
- [ ] Record screenshots/values of the above in the deploy runbook evidence (never commit secrets).

## 5. Blockers before real-email testing

1. Blaze billing decision + safeguards (`FIREBASE_COST_ESTIMATE.md`) — Auth itself is free at
   staging scale, but Functions depending on it are not deployable on Spark.
2. Reviewed staging build that lifts the emulator-only auth refusal **for staging only**.
3. Accounts-domain gate split (provisioning usable in cloud; synthetic fixture stays
   emulator-only) — without it, registration completes but provisioning refuses by design.
