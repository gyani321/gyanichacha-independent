# Entitlement security model

## Phase 8.2 · Local payment infrastructure

Only [verified synthetic billing events](PAYMENT_SECURITY_MODEL.md) in the isolated harness can add the mock-billing source. An active payment order by itself grants nothing. Existing free and earned access remain independent.

The trusted Next route authenticates and checks the Spark allowlist. Shared handlers require verified active users and existing staging eligibility. Learning uses resolveLearner, including guardian consent where supported. Hosted staging remains adult-only. Direct Firestore access stays denied. No client-supplied user role, wallet, badge, membership, date or price authorizes a request.

1. Resolve the learner and eligible curriculum. Verify publication and subject/language eligibility on delivery. Never deliver a question as an independent learning resource.
2. Use the published policy. Absence means legacy free access. Invalid configurations fail closed. A legacy bonus assessment still requires its original grant.
3. Accept free access, an unexpired and unrevoked grant for this profile, reward and curriculum, the configured earned badge for this profile, or valid scoped membership. Earned grants remain valid when an offer closes. Badge access ends when the badge or policy is removed.
4. Return safe metadata for locks. Hide descriptions, blocks, links, external video IDs, asset references and question data. Require access again before resource delivery, progress writes, bookmarks and assessment operations. Subject progress excludes locked mandatory items. Existing result disclosure rules remain in force.
5. Reuse redeemReward. The transaction reads current publication, scope, profile, policy version and cost, existing rights, balance, grant and deterministic debit. It rejects stale versions, inactive offers, insufficient balance and duplicates before committing the debit, balance mirror, entitlement and audit together. A revoked purchase cannot be silently charged again. GyaniCoins are non-transferable educational points with no cash value.

Super Admin changes use loadCmsCaller and the stored role. No additional publish, review or subscription grants are conferred. A policy is independent of editorial approval. The client cannot alter a policy through revision text. The existing CMS review, quality confirmation, reason and audit requirements remain in force.

Application gating withholds an external video ID until delivery. A public YouTube link remains accessible outside the application and can be shared. Already delivered content cannot be recalled. Sensitive premium media requires private hosting with origin access controls, authenticated delivery and short-lived authorization. Existing emulator signed URLs expire independently. No new media service is configured.
