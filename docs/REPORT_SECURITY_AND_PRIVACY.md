# Report security and privacy

All operations run through the signed-in backend with normal account and staging restrictions. Direct Firestore access remains denied. An adult learner cannot select a different profile. Super Admin analytics provides aggregates only. Reports exclude Tutor conversations, private questions, answers, account identifiers and raw attempt evidence from rendered output.

External sharing is off. The isolated harness alone enables the synthetic guardian path. An address or token alone grants nothing. A parent must authenticate, be verified and active and match the learner profile, active parent link, progress permission, consent reference and valid, unwithdrawn synthetic platform consent. The emulator marker is never production verification. Existing managed profiles require the same checks. Do not register real minors.

A report owner may issue a single recipient-bound random 32-byte token. Firestore holds its SHA-256 digest and expiry (at most 24 hours and never past the report lifetime). Issuance replaces the old grant. A fragment carries the secret outside the HTTP request path. Redemption checks the named report, signed-in recipient and current permissions. No public listing or indexed report pages. Share, revoke and delete use audited transactions.

Each read and app-triggered print or PDF export rechecks current authorization, academic context, expiry and current resource references. Previously downloaded copies and information already displayed cannot be recalled. Secure the device and avoid shared downloads. Expiry and revocation block subsequent access through the application.

The default lifetime is 90 days for report copies and 30 days for notices. Shorter current retention also constrains existing reports. Owners may delete a report. Bounded local cleanup affects report copies and learning notices only. It never deletes attempts, progress, rewards or historical grades. Before production, approve recipient verification, consent scope, access review, retention for intervals, delivery and audit records, incident handling and secure operational logging. Do not log token fragments or request bodies.
