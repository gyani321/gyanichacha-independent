# Phase 8 tracker

## 8.3 · Direct publishing, editing and moderation

| Owner tasks | State and evidence |
| --- | --- |
| 1, 2, 8, 14 · Scoped permissions, lifecycle and legacy recovery | Implemented locally. [Policy](DIRECT_PUBLISHING_POLICY.md) and [lifecycle](CMS_CONTENT_LIFECYCLE.md) |
| 3–7, 9, 10 · Full editing, private drafts, publishing, history and Studio | Implemented locally. [Author guide](CONTENT_EDITING_AND_REVISION_GUIDE.md) |
| 11–13 · Content Moderation, reports and administrative holds | Implemented locally. [Moderation guide](CONTENT_MODERATION_GUIDE.md) |
| 15, 16 · Assessment, premium and bilingual interface compatibility | Covered by [local checks](PHASE_08_3_TEST_MATRIX.md) |
| 17 · Verification and release handoff | Complete locally. All 43 scenarios passed, with 21 screenshots including the two visual corrections. [Report](PHASE_08_3_REPORT.md) and [case matrix](PHASE_08_3_TEST_MATRIX.md) |
| Live acceptance and deployment | Owner only. No live migration or blanket publication. Phase 9 remains pending separate approval. |

## 8.1 · Local implementation

| Work | State |
| --- | --- |
| Clean checkpoint and schema inventory | Complete at 4b572ccf2eaf3d64de03b6e7d721589da25b68a5 |
| Free and draft Premium plans, version history, admin configuration | Implemented |
| Content and assessment policies, server access, earned unlocks | Implemented |
| Student membership and public premium pages | Implemented |
| Verification | [Matrix](PHASE_08_1_TEST_MATRIX.md) |
| Live acceptance | Pending owner, independent of local completion |

## 8.2 · Local payment infrastructure

| Area | State |
| --- | --- |
| Provider interface and synthetic adapter | Implemented for isolated demo emulators |
| INR prices, quote and order workflow, coupons | Implemented locally |
| Signed inbox, reconciliation and idempotent subscription updates | Internal tests only |
| Student billing and Super Admin workspace | Implemented with gated local controls |
| Local acceptance | [Matrix](PHASE_08_2_TEST_MATRIX.md) |
| Merchant onboarding, real provider or SDK, public webhooks and live transactions | Awaiting separate owner authorization |
| Tax invoices | Unavailable pending business and tax configuration |

See [report](PHASE_08_2_REPORT.md), [owner checklist](BILLING_CONFIGURATION_REQUIREMENTS.md) and [integration guide](PAYMENT_PROVIDER_INTEGRATION_GUIDE.md). Phase 9 remains outside scope.
