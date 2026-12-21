---
name: release-checkpoint
description: Save synchronized task evidence, recover from interruptions or prepare an owner-reviewed release handoff.
---

1. Follow AGENTS recovery order. At initialization archive the previous approved specification and evidence, then store the full new task. Never replace a mismatched record on faith. Compare IDs, HEAD, actual files and logs.
2. Update the checklist and write verified decisions, results, failures, limits, task-owned PIDs and exact next action. Use the save procedure in docs/DEVELOPMENT_WORKFLOW_OPTIMIZATION.md and run node scripts/agent.mjs recovery. A hook receipt cannot establish completion.
3. Checkpoint after each module and before expensive work or interruption. At low allowance preserve evidence and stop only owned services. No polling or automatic continuation claims.
4. At genuine phase close update tracker, report, test matrix, PROGRESS, CHANGELOG, KNOWN_ISSUES, DECISIONS and HANDOVER. Review relevant architecture, API, schema, security and permission docs. Preserve previous evidence.
5. Prepare owner verification, outstanding approvals, environment, index and rollback instructions using docs/MVP_SPARK_DEPLOYMENT_GUIDE.md and docs/MVP_ROLLBACK_GUIDE.md when applicable. Never execute a release, change cloud configuration or advance phases automatically.
