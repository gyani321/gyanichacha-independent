---
name: security-audit
description: Review access boundaries, sensitive data flows and regression coverage without live probes.
---

Start read-only. Trace the relevant request, stored state and client projection against docs/SECURITY.md. Use CMS_PERMISSION_MATRIX.md, ENTITLEMENT_SECURITY_MODEL.md or REPORT_SECURITY_AND_PRIVACY.md only for matching surfaces.

- Check authentication, staging, role revocation, consent expiry, ownership, learner ID substitution, board/class/stream changes and concurrent operations. Look for database bypasses of the trusted transport.
- Verify published revision pointers and holds. Exclude drafts, superseded and archived material. Recheck premium access on retrieval, not just listing. Inspect answer-key isolation, active assessment restrictions, release policy, report links and private conversation exclusion.
- Check logs, exports, screenshots and client bundles for sensitive fields. Use node scripts/agent.mjs secrets. Report paths and categories only. Never paste credentials or private records.
- Use isolated synthetic denial cases and existing rule tests. Report impact, file/line, evidence, confidence and remaining risk. Keep findings distinct from changes.
