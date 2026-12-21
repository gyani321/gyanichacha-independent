# Learning analytics

The existing dashboard summarizes required learning. Performance, goals, reports and administration use the same server calculations in functions/src/modules/reporting/analytics.ts. See [metric definitions](ANALYTICS_METRIC_DEFINITIONS.md) and [recommendations](LEARNING_RECOMMENDATION_RULES.md).

The trusted backend resolves the active learner, eligible curricula, language and subject scope. It checks current hierarchy, published headers, moderation controls, assessment deliverability and accessFor before building resource menus. Server-created attempts pin the academic scope and revision. Legacy rows need a matching revision record or matching current revision. Only grade percentages, release status and the separate correctness projection are selected. The report stores private attempt and revision references for provenance. Student output omits this evidence.

## Read budget

Each request uses at most five curricula, 60 published resources and 12 assessments per curriculum. Header and hierarchy lookups cap unique IDs at 120 per group. Per learner the most recent 100 progress rows, 60 attempts, 100 study intervals, 100 XP events and 40 achievements bound the calculation. Local dates and dimensions filter this bounded window in memory. Link checks omit activity reads. An inbox load skips progress, time and XP. No polling or database-wide learner export runs. Prefer incremental daily aggregates before expanding this window in production.

Platform counts use Firestore aggregation. Learning metrics sample up to three eligible active adults among up to 20 matching profiles. Academic filters apply to that sample. Account status limits matching accounts. Platform counts remain global. The sample uses default reporting timezone. Premium use indicates progress on a current premium-enabled revision with valid access, which can also be earned. It does not establish payment. No financial estimates or learner drill-down.

Review firestore.indexes.json for learner/date ordering, history and notification cleanup before any authorized rollout. Local emulator execution cannot certify production index readiness. No rules relaxation, index deployment or scheduled infrastructure is required for the isolated verification.
