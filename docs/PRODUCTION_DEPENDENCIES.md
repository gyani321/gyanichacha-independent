# Activation register

All activations require explicit owner approval and documented acceptance. No service was connected. Cost categories need current owner quotes, budgets, spend alerts and an incident contact. Avoid storing any secret in this register.

| Dependency and state | Required approval and missing controls | Cost drivers | Verification and rollback |
|---|---|---|---|
| Spark staging only | Owner approves Blaze separately with billing IAM, budgets and quotas | Reads, writes, egress, storage, compute | Test isolated project and alerts, disable dependent features before any downgrade assessment |
| Auth and database | Separate production project, regional review, least privilege, deny-all client rules and reviewed indexes | Auth usage, index storage, aggregate reads | Test revoked login, wrong scope and actual query combinations, revert application first and preserve indexes |
| Render pilot | Approve production capacity, stable process, managed secrets, edge limits and region | Instances, bandwidth, builds | Cold and warm load test, route to prior artifact |
| Domain | Owner controls DNS, TLS, redirects, Auth allowlist and CAA | Registration, DNS service | Verify both names and recovery redirects, restore prior zone and auth configuration |
| Private media unavailable | Approve billing, storage IAM, signed short-lived retrieval after entitlement checks, scanning and deletion | Storage, transfer, scanning | Reject expired, revoked and wrong-owner downloads, turn off uploads and revoke links. [Firebase storage requirements](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024) |
| Payments isolated | Merchant, KYC, terms, pricing, tax and refund policy, approved adapter and webhook secret rotation | Fees, disputes, reconciliation | Sandbox signatures, replay, cancellation and refunds, disable checkout and reconcile outstanding orders |
| Guardian fixtures only | Identity and relationship verifier, evidence minimisation, consent versioning, legal and safety sign-off | Verification, manual review | Reject forwarded, expired and withdrawn authority, revoke links and suspend minor access |
| Mail simulated | Provider contract, region, sender verification, SPF/DKIM/DMARC, suppression and bounce handling | Messages and domain | Test controlled inbox and unsubscribe with approval, disable queue and rotate keys |
| Jobs local only | Reliable authenticated worker, leases, retry limits, clock, alerting and kill switch | Compute, scheduling, writes | Interrupt and replay, stop worker and reconcile leased jobs |
| Report delivery disabled | Require guardian, privacy, mail and job gates, current permissions and minimal previews | Rendering, delivery, retention | Check link expiry and consent change, stop delivery and revoke shares |
| Monitoring local logs | Retention region, restricted sink, scrubbed traces, on-call thresholds, provider review | Ingest, storage, alerting | Synthetic failure and redaction review, disable exporter and retain necessary incident evidence |
| Backups drill only | Encrypted independent copies, IAM and recovery objectives | Backup, PITR, retrieval, drills | Restore into quarantine and reconcile, isolate bad copy and switch to last validated snapshot |
| AI phases 9.2 and 9.3 deferred | Separate provider, privacy, accuracy, abuse controls and personalization approvals | Tokens, safety, evaluation | No live test approved. Keep all provider flags absent |
