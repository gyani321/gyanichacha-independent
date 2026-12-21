# Release gates

A local result alone never authorizes a release. Record artifact, test evidence, approver, date, expiry and rollback owner for every decision. Gates are independent. Keep every unapproved capability off.

| Gate | Required acceptance | Authority and state |
|---|---|---|
| Local candidate | Reconcile recovery, review source and lockfiles, lint, types, unit, deny-all, integration, bilingual UI, build, preflight and known risks | Engineering evidence in test matrix, owner review pending |
| Restricted staging | Approved artifact and secrets, pinned project, deny-all, indexes, consent restrictions, active adult tester, expired tester and outsider, disabled mocks, health, rollback | Owner and security review required, no hosted test here |
| Adult public | Separate production project and launcher, capacity, incident response, legal entity, contact and retention operations, restore rehearsal, DNS, HTTPS, load and accessibility sign-off | Owner, operations and counsel, blocked |
| Real minors | Verified adults and relationship evidence, child privacy and safety review, consent withdrawal, access revocation, data minimisation and independent negative tests | Separate owner, legal and safety approval, blocked |
| Paid memberships | Approved commercial and tax terms, merchant adapter, signatures, reconciliation, disputes, renewal and refund acceptance | Owner and finance, blocked |
| Email and scheduled reporting | Verified recipient and current consent, provider contract, opt-out, secure links, retry limits, reliable schedules and deletion | Owner and privacy review, blocked |
| Private media | Approved billing, private origins, upload validation and download revocation | Owner and security review, blocked |
| Real AI Tutor | Separate phases 9.2 and 9.3 approval, provider privacy, budget limits, safety evaluation, scope and integrity tests | Deferred by owner |

## Prioritized owner verification

1. Review [audit](PRODUCTION_SECURITY_AUDIT.md), patched toolchain, [local evidence](PHASE_11_TEST_MATRIX.md), residual access, legal and operating risks. Reproduce via [manual lane](RELEASE_AND_ROLLBACK_GUIDE.md) on an approved candidate. Require independent review of high-impact paths.
2. For a separately authorized restricted release follow [deployment](PRODUCTION_DEPLOYMENT_GUIDE.md). Check no indexing on public and private URLs, configuration probe, liveness, expected CSP, fresh adult sign-in, recovery and denied revoked or unlisted accounts. Inspect browser console and network on physical devices without a test shim.
3. With approved synthetic adults verify each grade group, profile, lesson, saved progress, grading and pending review, wallet balance, locks, report print and download, inbox and optional reminders. Validate account export, review ticket and restricted queue handling. Confirm second account cannot read data or reuse links.
4. Use approved contributor and admin fixtures to verify scope denial, publishing, edit history, moderation hold removal from learner views, audit entries and sampled metrics. Confirm paid checkout, provider controls, real-minor access and external report delivery remain unavailable. Verify direct-client Firestore denial without granting new live access.
5. Exercise keyboard and screen reader, English and Hindi at mobile, tablet and desktop widths. Check text in browser print PDF with assistive technology. Measure warm and sleeping host behavior, investigate learner layout shift and writer load variability. Rehearse release rollback and [recovery](BACKUP_AND_DISASTER_RECOVERY.md) before production.
6. Complete [privacy sign-off](PRIVACY_AND_COMPLIANCE_REQUIREMENTS.md) and [dependency register](PRODUCTION_DEPENDENCIES.md) for the intended audience. Decide on production hosting, budget, data region, on-call rota, deadlines, retention and verified contacts. Do not connect the domain or switch on indexing until approval.
