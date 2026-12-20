# Membership architecture · Phase 8.1

## Phase 8.3 · Publication compatibility

Direct publish and editing preserve the existing stable resource or assessment policy. If a previously classified projection lacks its required policy on replacement, publication fails closed. Referenced questions must still be current for new assessment offers and starts. Release of a hold does not publish or grant access. No plan, payment or provider configuration is part of the editor.

## Phase 8.2 · Local payment infrastructure

The existing projection now accepts mock-billing only under explicit isolated test conditions. Verified captures, renewals, cancellation and refund effects are described in the [subscription lifecycle](SUBSCRIPTION_LIFECYCLE.md). The earlier simulation source remains available for Phase 8.1 fixtures.

## Inventory and ownership

The existing account gate, learner profile, consent and board, grade, stream and language resolution precede access checks. The active curriculum still determines academic eligibility. Public curriculum visibility does not grant a paid capability. No migration or backfill is needed.

| Record | Responsibility |
| --- | --- |
| membershipPlans/{free or premium} | Current editable definition. Without a record the server supplies active Free and draft Premium. Name, bilingual description and capability text, optional curriculum ID, interval, price in minor units with currency, status and optimistic version. |
| membershipHistory/{auto} | Immutable through the API. Full plan or access configuration snapshot, key, actor UID and server timestamp, written with the current version and standard audit event. |
| memberships/{profileId} | Trusted subscription record. profileId, planId, source, status, startsAt, expiresAt, optional curriculumId and revokedAt. Firestore timestamps. No activation endpoint. |
| accessPolicies/{resource:contentId or assessment:assessmentId} | Versioned rules keyed by stable item ID. All empty means free. Premium, positive coin cost and one badge can be combined. |
| publishedContent, contentRevisions, assessments | CMS copies current policy and offer version into the projection at publication. An explicit administrator change updates the live projection or assessment in the same transaction. Reviewed bodies and pinned question revisions remain unchanged. |
| learnerState, studentProfiles | Existing wallet and balance mirror. No additional balance. |
| coinTransactions, entitlements | Existing deterministic redemption ledger and grants. Educational grants add curriculumId and offerVersion. Legacy catalogue IDs including bonus-practice-set continue to work. |
| achievements | Existing profile and badge records from trusted award events. Eligibility is evaluated at read time without minting another grant. |

## Lifecycle

Free stays active globally. Premium plan status controls inclusion, independently of a learner subscription. Capability text describes the offer. Only explicit access policies grant resource rights. Optional monthly, quarterly and annual metadata is stored for future use. There is no checkout, payment provider or subscription worker.

An active simulation requires a matching profile and plan, local synthetic project with loopback Firestore, simulation source, active plan, matching curriculum scopes and server time inside [startsAt, expiresAt). Future or missing dates give no access. Cancelled and revoked records stop access immediately. The end boundary is exclusive, with no scheduled job. Free items and valid earned grants survive subscription expiry. In-progress assessments retain saved answers and the original deadline. Opening, saving, submitting or reading results requires current access and a published assessment. Time continues while locked. A new entitlement can restore access subject to existing attempt rules.

## Read bounds

Student membership lists up to 100 restricted projections, 200 published assessments and 100 grants before local filtering. Admin reads up to 100 revisions and 100 assessments, with exact ID lookup and 50 records per monitoring section. The history view shows the latest 50 changes. These are bounded views, not exhaustive exports. Standard topic and assessment routes still enforce access independently. Review paging and query cost before catalogue expansion.

See [security](ENTITLEMENT_SECURITY_MODEL.md), [authoring](PREMIUM_CONTENT_GUIDE.md) and [remaining work](PHASE_08_TRACKER.md).
