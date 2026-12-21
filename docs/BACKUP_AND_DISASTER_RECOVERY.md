# Recovery plan

These are proposed objectives, with no production guarantee. Require the owner and incident lead to approve budgets, hosting regions, data processors, retention, operators and rehearsal results. Current Spark pilot has no durable scheduled backup. [Managed export/import](https://firebase.google.com/docs/firestore/manage-data/export-import) needs billing, permissions and a secured bucket. [Backup and PITR](https://firebase.google.com/docs/firestore/quotas) incur costs outside free usage. Never export live data into development.

| Set | Target maximum loss / recovery | Protection before launch |
|---|---|---|
| Auth, principals, consent, guardian links and revocations | 1 h / 4 h | Protected identity recovery plan independent of Firestore, UID and provider mapping, deny access on uncertainty |
| Assessments, grades, answer keys, orders, subscriptions and ledger | 1 h / 4 h | PITR and transaction reconciliation, encrypt keys separately, preserve immutable events |
| Revisions, publication pointers, moderation, curriculum and reports | 24 h / 8 h | Daily consistent recovery point plus revocation overlay and audit |
| Configuration, indexes, rules and release | Every approved change / 2 h | Reviewed versioned manifests, immutable builds and secret-manager references |
| Future media | 24 h / 24 h | Private versioning, inventory checksums and key recovery |

1. Authorize least-privilege separate backup and restore identities. Encrypt copies, isolate access, require two-person approval and test restore permissions. Proposed 30-day rolling retention subject to legal holds, minimisation and deletion obligations. Monitor age, size, integrity and failed copies daily. Record manifests, timestamps, counts and checksum evidence without record content.
2. On incident isolate writes and delivery, preserve logs, revoke compromised credentials, assess breach duties and choose the last trusted point. Restore into a separate locked recovery environment with direct access denied and providers off. Never import over live data. Recover Auth independently with approved tooling or verified re-enrollment. Treat credential material as secrets. Revoke sessions and require reauthentication.
3. Recreate indexes and rules, verify UID references, revisions, publication holds, attempt snapshots and grading totals. Reapply withdrawals, expiry, erasure and sharing revocation since the recovery point. Quarantine orphans. Reconcile wallet and billing event identifiers before considering any provider replay. Prevent re-sending reminders or receipts.
4. Verify denial tests, sample counts and digests, dry-run rollback, obtain owner approval and cut over once. Monitor errors and access revocations. Revert routing and keep writes paused if validation fails. Record actual loss and elapsed recovery time. Rehearse quarterly and after schema changes. Dispose of temporary copies per policy.

Local candidate drill uses loopback Auth and Firestore only. It reads one synthetic Auth identity, copies its user, student profile and confirmed request into a fresh isolated namespace with create-only writes, compares the returned documents including timestamp values and verifies UID continuity. This exercises document round-tripping. Auth restoration, managed exports, encryption recovery, full point-in-time consistency and actual recovery objectives remain untested.
