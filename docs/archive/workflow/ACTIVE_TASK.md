# GyaniChacha — Development Environment Optimization

## Objective

Optimize the existing AI-assisted development workflow using reusable Skills, selective MCP integrations, deterministic scripts, lifecycle hooks and persistent recovery mechanisms.

The objective is to reduce unnecessary context consumption, repeated reasoning, redundant testing and manual intervention while maintaining or improving implementation quality.

Make the development environment reusable across Codex and Claude Code where practical.

Complete this as one consolidated task.

## Current project state

- Phase 10 complete locally.
- Unit tests: 242/242.
- Firebase regression tests: 20/20.
- Hosted production build: 227/227 pages.
- Phase 10 recorded usage: 498,532 tokens.
- Persistent goal successfully completed.
- Recovery checkpoint: P10-20261221T032935679687Z.
- Phase 9.2 and 9.3 intentionally deferred.
- Phase 11 not started.

Preserve all existing uncommitted implementation work.

## 1. Inspect the existing environment

Audit:

- Installed Codex version and supported capabilities.
- AGENTS.md and nested instruction files.
- Existing Skills, plugins, MCP servers and hooks.
- Project scripts and testing utilities.
- Recovery documentation.
- Architecture and developer documentation.
- Git status and ignored files.

Identify duplicated instructions, oversized context files, redundant test execution and excessive command output.

Consult current official Codex and Claude Code documentation before adding agent-specific configuration.

Do not assume a feature is supported by the installed version.

## 2. Optimize AGENTS.md

Keep AGENTS.md concise and authoritative.

Retain essential always-applicable instructions:

- Architecture boundaries.
- Security restrictions.
- Approved development workflow.
- Recovery requirements.
- Firebase and live-project restrictions.
- Git and deployment restrictions.
- Brand preservation.
- Deferred development phases.

Move detailed task-specific procedures into focused skills and reference documents.

Do not weaken existing requirements.

Avoid automatically reading every architecture document during every session.

## 3. Create reusable project skills

Use the supported repository-level skill directory.

Create six focused skills:

### phase-development

- Read approved task specification.
- Inspect relevant source files.
- Maintain implementation checklist.
- Work through internal milestones.
- Verify completion.
- Preserve existing functionality.

### firebase-engineering

- Firebase Auth and Firestore conventions.
- Trusted Next.js backend transport.
- Emulator-first development.
- Academic scope enforcement.
- Transactional writes.
- Query optimization.
- Spark compatibility.
- Safe production configuration inspection.

### frontend-design

- Approved GyaniChacha brand system.
- Existing component reuse.
- English and Hindi localization.
- Age-adaptive interfaces.
- Responsive design.
- Accessibility.
- Browser verification.

### security-audit

- Authentication and authorization.
- Server-authoritative permissions.
- Student privacy.
- Guardian consent.
- Assessment integrity.
- Premium entitlements.
- Content moderation.
- Secret exposure prevention.
- Cross-account isolation.

### testing-automation

- Targeted test selection.
- Strict TypeScript.
- ESLint.
- Unit and integration verification.
- Existing Playwright workflows.
- Memory-efficient emulator execution.
- Regression evidence reuse.
- Process cleanup.

### release-checkpoint

- Synchronized recovery files.
- Safe interruption handling.
- Working-tree preservation.
- Verification evidence.
- Release documentation.
- Owner-side deployment instructions.

Each skill must have concise discovery metadata and focused instructions.

Put lengthy technical details in supporting reference files and load them only when relevant.

Prefer references to existing authoritative project documentation instead of duplicating it.

Avoid adding unnecessary skills or automatically loading every skill for every task.

## 4. Deterministic scripts

Reuse existing scripts before creating new ones.

Create or improve lightweight cross-platform scripts for:

- Git working-tree inspection.
- Recovery checkpoint validation.
- Documentation link validation.
- Translation key parity.
- Secret-risk inspection with redacted output.
- Targeted test execution.
- Test result summarization.
- Service and emulator process inspection.
- Safe cleanup of task-owned processes.

Prefer Node.js where appropriate for compatibility with Windows and future development environments.

Scripts should return compact actionable summaries.

Save detailed logs locally and display relevant failures or bounded excerpts rather than repeatedly loading entire logs into model context.

Do not automatically commit, push, deploy or modify live services.

## 5. Hooks and automatic recovery

Inspect lifecycle hooks supported by the installed Codex version.

Prepare lightweight hooks where supported for:

- Session initialization.
- Recovery checkpoint validation.
- Pre-compaction checkpoint reminders or persistence.
- Safe interruption handling.
- Session completion checks.
- High-risk command warnings.

Distinguish deterministic recovery metadata from semantic task summaries that require the agent.

Hooks must not fabricate completed tasks or test results.

Avoid running full lint, build or integration suites after every file edit.

Keep hook output short.

Do not configure recursive hooks, uncontrolled model calls or excessive background processes.

Preserve the existing synchronized checkpoint mechanism.

When usage limits approach, prioritize saving progress.

Do not claim that hooks can guarantee execution after a hard quota cutoff or automatically restart a session after allowance restoration.

## 6. Evaluate MCP integrations

Inspect current MCP support and existing configurations.

Evaluate only relevant candidates:

- Official OpenAI Developer Documentation MCP.
- Official Firebase MCP or documentation tooling.
- Official GitHub MCP.
- Official Playwright MCP.
- Other official framework documentation tools only where clearly beneficial.

For each candidate, document:

- Actual purpose.
- Setup requirements.
- Tool and context overhead.
- Authentication requirements.
- Available permissions.
- Data transmission risks.
- Free-tier availability.
- Whether existing local commands already solve the problem.

Prefer a small number of tools with measurable benefits.

Do not blindly install third-party MCP servers.

Do not grant unrestricted production Firebase access.

Do not expose credentials, private student information or proprietary source code to unapproved external services.

Prepare recommended configurations and exact installation commands.

Obtain owner approval before connecting authenticated external accounts or activating external servers.

## 7. Claude Code compatibility

Prepare lightweight Claude Code compatibility instructions referencing existing project rules and reusable skills.

Avoid maintaining two independent copies of the entire project instruction set.

Keep agent-specific configuration separate from shared workflows.

Do not install Claude Code, purchase subscriptions or configure external API credentials.

## 8. Subagent strategy

Document appropriate use of specialized agents for:

- Read-only architecture exploration.
- Independent security reviews.
- Focused test analysis.
- Frontend accessibility inspection.
- Large independent implementation tasks.

Default to a single primary coding agent.

Use subagents only when context isolation or parallel work provides a meaningful advantage.

Avoid multiple agents editing the same files simultaneously.

Do not assume subagents reduce total token consumption.

## 9. Efficiency benchmarking

Record the Phase 10 usage of 498,532 tokens as historical context.

Do not treat it as a controlled benchmark for differently sized development phases.

Prepare small representative comparison tasks such as:

- Locate a specific backend permission check.
- Validate translation parity.
- Investigate a failed test.
- Inspect an existing recovery checkpoint.
- Find the appropriate verification command.

Compare existing and optimized workflows using available metrics:

- Input tokens.
- Cached input tokens.
- Output tokens.
- Number of tool calls.
- Context size.
- Execution time.
- Task correctness.
- Unnecessary repeated commands.

Use a comparable baseline, model and task scope.

Keep benchmarking bounded to avoid wasting subscription allowance.

Record actual measurements only.

If token metrics are unavailable, explicitly document that limitation.

Do not fabricate percentage savings.

## 10. Usage-limit recovery

Save this complete specification as the active task.

Maintain synchronized ACTIVE_TASK.md, CHECKPOINT.md, RESUME.md and TEST_PROGRESS.md.

Update checkpoints after each logical module.

When allowance information is available:

- Below 25%: finish the current logical module.
- Below 15%: avoid expensive new operations.
- Below 10%: save recovery state immediately.

If exact allowance is unavailable, continue frequent incremental checkpoints.

If interrupted, resume from the latest verified checkpoint when usage becomes available.

Use persistent Goals if supported.

Do not repeat completed tasks.

Do not circumvent provider usage limits.

## 11. Verification and deliverables

Verify:

- Existing application source remains preserved.
- Existing uncommitted work remains preserved.
- Skills are discoverable.
- Skill metadata is concise and valid.
- Instructions do not conflict.
- Scripts work with the current Windows environment.
- Hooks are compatible with the installed agent.
- Recovery documents remain synchronized.
- No credentials are exposed.
- No external services are activated without approval.

Create:

- docs/DEVELOPMENT_WORKFLOW_OPTIMIZATION.md
- docs/AGENT_SKILLS_GUIDE.md
- docs/MCP_INTEGRATION_GUIDE.md
- docs/AGENT_EFFICIENCY_BENCHMARK.md

Document exact usage instructions and any manual configuration or trust approval required.

Preserve earlier application test evidence where this tooling-only task does not invalidate it.

## Restrictions

- Do not start Phase 11.
- Do not implement Phase 9.2 or 9.3.
- Do not redesign the website.
- Do not modify application business functionality.
- No external AI API calls.
- No paid services.
- No unrestricted cloud access.
- No unauthorized MCP connections.
- No live Firebase mutations.
- No automatic commits, pushes or deployment.
- No destructive Git commands.
- No fabricated benchmark results.

Complete the development environment optimization, finalize recovery documentation and provide a concise report before stopping.

<!-- recovery -->

## Working checklist

Development Environment Optimization · DEV-20261221T041037619Z · HEAD f203fa3b0560d1e512cbcf6e17d61fe220734ea8 · main · 127 working paths · staged 0

- Complete · 1 Inspect the existing environment
- Complete · 2 Optimize AGENTS.md
- Complete · 3 Create reusable project skills
- Complete · 4 Deterministic scripts
- Complete · 5 Hooks and automatic recovery
- Complete · 6 Evaluate MCP integrations
- Complete · 7 Claude Code compatibility
- Complete · 8 Subagent strategy
- Complete · 9 Efficiency benchmarking
- Complete · 10 Usage-limit recovery
- Complete · 11 Verification and deliverables

Next · Optimization complete locally. Stop. Review docs/DEVELOPMENT_WORKFLOW_OPTIMIZATION.md and use /hooks only after owner review. No further phase approved.

Evidence · PASS scoped ESLint, 6/6 tooling tests, 5/5 targeted translations, 1884 matching entries, 461 local file links, no heuristic findings across 646 text files (264 skipped). Six skills and six untrusted fixture hooks recognized. Verified all 887 baseline paths, 881 byte-identical, six intended workflow edits. Phase 10 evidence retained without repeating application suites.

Outstanding · NOT TESTED interactive trusted hook firing, Claude model sessions and external servers. Manual trust required. Per-task model tokens unavailable. No unresolved verification failures.

Services · No task processes or servers. Nine loopback ports clear. Pre-existing Node 16280 untouched.

Decisions · Reuse local harnesses, opt-in trusted hooks, single primary agent. Prior Phase 10 recovery preserved under docs/archive/phase-10.

Restrictions · Preserve 103 initial working paths. Tooling only. No new phases, live writes, external activation, secrets, paid services, commits, pushes or deployment.
