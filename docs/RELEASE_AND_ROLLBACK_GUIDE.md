# Manual release lane

No GitHub workflow, production promotion or billable execution is enabled. Owner review is required before installing this command on a CI runner.

1. Inspect HEAD, actual changes, ignored secrets and synchronized checkpoint. Use a disposable Windows or Linux runner, Node 24 and both reviewed lockfiles. Run npm ci then npm --prefix functions ci. Provide only local demo configuration.
2. Run `node scripts/release-check.mjs --quick` for links, parity and redacted risk checks. Full `node scripts/release-check.mjs` adds ESLint, strict app and handler types, one-worker Vitest including security, hosted demo build and offline startup tests. It stops on failure. Review .agent-local/release-* privately and use the referenced .tmp83-build log. Restrict access, retention and artifact publication. Never attach unfiltered emulator logs. Do not repeat a full lane if equivalent steps passed on unchanged inputs.
3. Use `node scripts/phase83-verify.mjs candidate`, followed individually by regression, workflow, tutor and reporting with the same prefix. Require loopback only, local Chrome and compatible Java. Set P11_REPORTS=true for separate report captures and TUTOR_ONLY=true plus PRESERVE_TUTOR_CAPTURES=true after rules regression. Stop on a failed stage and check `node scripts/agent.mjs services`. Never import user fixtures. Preserve prior evidence.
4. Record artifact digest, commit, lockfiles, build environment names, approvals, owner, rollback ID and metrics. The demo artifact is for verification only. Follow the staging deployment guide for a separately reviewed staging build. Promote only after the applicable checklist passes.

## Rollback

If auth bypass, incorrect entitlements, unexpected provider traffic, loss of integrity, sustained error spikes or latency regressions appear, stop rollout and restrict access. Preserve redacted evidence and notify the incident owner. Freeze writes and delivery if data integrity is uncertain. Disable affected capabilities at the server, revoke compromised credentials and restore the previous compatible reviewed application and environment using the hosting release history. Rebuild with security fixes if the prior version is vulnerable. Keep deny-all rules, required indexes and all user data. Never revert educational records to undo a code release. Use isolated recovery only after explicit incident approval.

Verify liveness and readiness, authorized and revoked sessions, private access, incident-specific tests, payment and mock isolation, current holds and reporting authorization. If traffic moved, restore previous DNS and allowlists with TTL monitoring. Compare error and latency distributions before re-opening. Record impact, timeline, corrective action and independent review.
