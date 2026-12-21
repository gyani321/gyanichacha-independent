# Project skills

Codex discovers repository skills from [.agents/skills](../.agents/skills/). Start at the repository root. Use `/skills` or type `$` to inspect discovery. Invoke only the matching workflow, for example `$testing-automation investigate a failed catalog test`. Restart the client if the list is stale. See [Codex skills](https://developers.openai.com/codex/skills/).

| Skill | Use when | Load on demand |
| --- | --- | --- |
| [phase-development](../.agents/skills/phase-development/SKILL.md) | Implement or resume an approved phase | Current roadmap, affected architecture and lifecycle |
| [firebase-engineering](../.agents/skills/firebase-engineering/SKILL.md) | Change data, transactions or trusted operations | Transport guide, schema, rules, indexes |
| [frontend-design](../.agents/skills/frontend-design/SKILL.md) | Build or review responsive student and admin UI | Brand, themes, shell and relevant screenshots |
| [security-audit](../.agents/skills/security-audit/SKILL.md) | Review permissions, projections or sensitive records | Security and domain policies |
| [testing-automation](../.agents/skills/testing-automation/SKILL.md) | Choose checks or investigate a failure | [Local verification map](DEVELOPMENT_WORKFLOW_OPTIMIZATION.md) |
| [release-checkpoint](../.agents/skills/release-checkpoint/SKILL.md) | Save progress, recover, close a phase or prepare release guidance | Current evidence, deployment and rollback guides only when needed |

Use the project root for paths inside skill bodies. Descriptions provide routing. Only load the selected body and references needed for the current decision. Validate new metadata with the installed skill-creator quick_validate.py when available and rerun the [local tests](../scripts/agent/workflow.test.mjs).

## Claude Code

[CLAUDE.md](../CLAUDE.md) imports the shared rules once through the [documented import mechanism](https://code.claude.com/docs/en/memory). Review the import with `/memory` after opening a trusted workspace. Ask Claude to read the chosen SKILL.md explicitly. No duplicate .claude skill tree, plugin, settings file, permission override or automatic cross-client hook execution is needed. [Claude native skill discovery](https://code.claude.com/docs/en/skills) differs across versions. We tested the shared files and installed version locally without starting a Claude model session.

## Delegation

Default to a single primary agent. Delegate only when authorized, supported and worth the coordination overhead. A read-only explorer can return a short permission trace. A separate reviewer can check denial cases without seeing the proposed verdict. A test analyst can isolate the first failing location from redacted logs. An accessibility reviewer can inspect synthetic images and keyboard paths. Give each a concrete question, minimal input and a bounded response.

For independent implementation, assign disjoint paths and interfaces. The primary agent owns recovery records, shared configuration, integration, verification and cleanup. Never run competing emulators or assign overlapping edits. Do not forward credentials, private logs or student content. Include all agents' time and usage when evaluating costs. Separate context can increase overall consumption.
