# Future Parent Email Reporting — Feasibility Note (not implemented)

**Status:** Documented for a future approved phase only. Nothing here is
implemented, and no email is sent by the current build. Builds on
`docs/AUTH_AND_ONBOARDING_AUDIT.md` §11.

## Idea

Replace/supplement the deferred parent dashboard with an **optional verified
parent-email connection**: a guardian links an email address to receive
periodic progress reports for a learner. The email is a notification
channel only — it never authenticates anyone and never changes consent.

## How linking would work (when approved)

1. Signed-in verified guardian requests a link for one learner.
2. Server stores a single-use, expiring (≤24 h), hashed token bound to
   (learnerId, guardianUid) and emails it — never a client-minted flag.
3. Opening the link while signed in as that guardian binds
   `parentLinks/{id}.reportEmail` (+ verified timestamp); a different
   signed-in identity is refused. Every step audit-logged and rate-limited.
4. Guardian can unlink any time; withdrawal/decline/expiry stops reports
   immediately (checked at send time via the existing effective-access
   predicate: active link + granted + unexpired consent + active profile).

## Report contents (appropriate)

Learning minutes/topics covered, streaks, quiz attempt/score summaries, next
suggested topics. Never: precise location, free-text messages, other
learners' data, answer keys, advertising/tracking pixels.

## Infrastructure decision needed

- **Spark today:** link records + token flow can run through the trusted
  Next.js backend; there is no scheduler and no mail provider.
- **Scheduled sending** needs Blaze (Cloud Scheduler + Function) or an
  external cron against a trusted API, plus a mail-provider choice and
  owner/legal approval. Generate-on-login/digest-on-demand is the interim
  option.

## Dependencies / blockers

Real guardian verification remains the launch blocker for all minor-related
features; report email must stay behind consent gates regardless of UI
simplification. Parent dashboard UI remains deferred until then.
