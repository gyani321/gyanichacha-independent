# Development workflow optimization

2026-12-21 · Tooling only. Phase 10 remains the application baseline. Phases 9.2 and 9.3 stay deferred and Phase 11 has not started. See [skills](AGENT_SKILLS_GUIDE.md), [MCP choices](MCP_INTEGRATION_GUIDE.md) and [measured command output](AGENT_EFFICIENCY_BENCHMARK.md).

## Audit

At entry main had 103 working paths, zero staged and HEAD f203fa3b0560d1e512cbcf6e17d61fe220734ea8. The [previous specification](archive/phase-10/ACTIVE_TASK.md) and its three companion records are archived. The old verification log retains the same evidence with relative links adjusted. The current log links to [prior evidence](archive/phase-10/TEST_PROGRESS.md) without duplicating old test history. Ignore local env files, credentials, emulator data, caches, build trees and verification logs. Do not print them.

- Windows had Node 24.15.0, Codex CLI 0.179.0 and Claude Code 2.1.214. No installation or user configuration change. Root AGENTS.md was the only applicable instruction file. No previous repository skills, hooks or MCP entries. The user configuration contained a node_repl MCP entry and plugin entries for apps, visualization, office documents, templates, browser and computer use. The session also advertised installed system and plugin skills. Configuration alone does not establish active connections. Claude settings had plugin and marketplace keys. No credential values were needed.
- The old start instructions repeated the resume sequence and requested six broad documents. PROGRESS alone was 83,728 bytes, DECISIONS 38,851 and KNOWN_ISSUES 38,737. Use current sections and task references. AGENTS was 10,066 bytes at Git HEAD before the owner's additional recovery instructions. The optimized file was 4,758 bytes at measurement. Both Next.js managed blocks remain.
- Full Git listings, framework route tables, raw emulator transcripts, repeated historical evidence and large browser images are expensive context. Use summaries first. Do not paste login links or private logs. A successful hosted build already compiles Functions. The regression harness includes the hosted rules tests. When those are still valid, set TUTOR_ONLY and PRESERVE_TUTOR_CAPTURES as in the [Phase 10 instructions](PHASE_10_REPORT.md). Never run every mode by default.

## Commands

From the repository root, use Node 24 and the existing installed dependencies. In Windows PowerShell use npm.cmd or codex.cmd if script policy blocks shims. Each command below can run independently. Checks exit zero on success, one on findings or occupied ports, and two on invalid arguments or execution errors. Unit runs propagate the child result.

~~~sh
node scripts/agent.mjs status
node scripts/agent.mjs recovery
node scripts/agent.mjs plan
node scripts/agent.mjs services
node scripts/agent.mjs links
node scripts/agent.mjs parity
node scripts/agent.mjs secrets
node scripts/agent.mjs test tests/i18n/messages.test.ts
node scripts/agent.mjs summary RUN-UUID
node scripts/agent.mjs cleanup RUN-UUID
node --test --test-concurrency=1 scripts/agent/workflow.test.mjs
~~~

- Status gives branch, HEAD, XY counts (dot means blank) and a local path list. Inspect relevant staged and unstaged diffs and untracked files before editing. Recovery compares current headers, shared checklist and state and actual Git HEAD. A valid header cannot certify semantic completeness or a clean tree.
- Links checks local relative inline Markdown file targets outside fenced code. It skips remote URLs, fragments, root URLs and reference definitions. Parity compares English and Hindi ordered keys, primitive types and array lengths using the same shape convention as tests/i18n/messages.test.ts. Neither command replaces manual review.
- Secrets checks tracked and nonignored untracked regular text files up to 2 MB. It reports risky filenames, credential patterns and line numbers without matching text. It skips binary, oversized, symlink and ignored files. This heuristic cannot certify absence of secrets. Stop and review privately on a hit. Never upload the logs.
- Test takes one explicit repository unit file outside tests/firebase. It runs Vitest with one thread worker, no shell and no file parallelism. Summary rereads the recorded exit and extracts counts and failure locations without replaying the test. Raw local test logs can contain private information. Keep .agent-local private and ignored. No automated cleanup of owner data.
- In a second terminal use cleanup with the live run UUID to request cancellation from its own supervisor. Only that parent can stop its direct test child. Arbitrary PIDs are rejected. Stale markers after hard termination cannot signal another process. Services reuses scripts/lib/emulator-data.mjs to inspect configured loopback ports and report Windows listener PIDs when available. A port check cannot prove ownership. Existing emulator harnesses own their teardown. Do not kill a listener based on a name, port or historical PID. Recheck ports after exit.

## Saving and resuming

Follow [AGENTS.md](../AGENTS.md). Read the current specification and active sections first. Use earlier evidence as needed. Inspect the source and logs. A primary agent must supply semantic facts and actual results. Preserve Goals when supported. Initialize a new task with the full owner specification, never a generated summary.

1. Run status and recovery. Prepare a private UTF-8 JSON file at .agent-local/update.json using the current shared ID for previous. Fill all fields with real values. Tasks use Complete, In progress, Pending or Blocked followed by a middle dot. The following is a schema example only.
2. For a new task archive the exact old ACTIVE_TASK.md in docs first. Add archive (its relative path) and spec (full new Markdown text) to the JSON. Read the text from a local file to avoid escaping errors. Omitting both preserves the existing specification. To avoid duplicating prior results, optionally set archiveEvidence to a path such as archive/phase-10/TEST_PROGRESS.md relative to docs. The saved evidence must match the entire historical suffix before replacement by a link. Never put credentials in the specification or metadata.
3. Run `node scripts/agent.mjs save .agent-local/update.json` followed by `node scripts/agent.mjs recovery`. Retain the new ID for the next write. Save before heavy checks, after each module and important result and before interruption. Continue at the first unfinished requirement. Do not rerun valid checks.

~~~json
{
  "previous": "COPY-CURRENT-ID",
  "phase": "Owner-approved task title",
  "tasks": ["In progress · Review the approved scope", "Pending · Verify"],
  "next": "Inspect the named files and record findings",
  "result": "NOT TESTED · No checks run yet",
  "issues": "List actual failures, dependencies and skipped checks",
  "services": "Record only known task-owned processes and ports",
  "decisions": "Record any implementation decisions",
  "limits": "Retain the specific owner restrictions and AGENTS rules"
}
~~~

The writer takes an exclusive lock, checks the expected ID, builds and validates four complete temporary files, checks for concurrent edits, replaces each file by rename and verifies the common ID. It attempts rollback on ordinary failures. There is no portable single transaction covering four files. If interrupted compare timestamps, surviving temporary files, previous copies, actual Git HEAD, status and evidence. Preserve both versions before reconciling. Confirm the writer has exited before manually clearing a stale local lock. Reconcile a legitimate HEAD change before supplying reconciledHead with the previously recorded SHA. Never use it to bypass a mismatch. The validator cannot repair semantic drift.

## Local hooks and trust

The [official Codex hook reference](https://developers.openai.com/codex/hooks/) describes project trust, lifecycle and command input. This CLI reported stable hooks and Goals. Its generated app-server schema supports all six selected events. Review [.codex/hooks.json](../.codex/hooks.json), [the handler](../scripts/agent/hook.mjs) and [recovery helper](../scripts/agent/recovery.mjs) before granting trust. In a fresh local Codex CLI open this repository, trust the project only after review, then inspect `/hooks` and approve only the intended definitions. Recheck after changes, including referenced script edits. Disable individual hooks there. Never bypass the trust gate. No trust changes were made to the owner project or account.

The handler uses Node and Git from PATH and resolves the Git root with shell command substitution. PowerShell and POSIX shells support this form. Use the manual commands if the host lacks command hooks, uses a different shell or cannot resolve Git or Node. Agent hosts do not all run local hooks. Claude uses [the shared import](../CLAUDE.md) and manual checkpoints.

| Event | Effect |
| --- | --- |
| SessionStart | Validate records and return one short context reminder |
| PreToolUse matching Bash | Heuristic warning for risky Git, destructive, process or cloud commands. No permission grant or denial |
| PreCompact | Validate and remind the operator to save semantic facts |
| Interrupt, SessionEnd | Best-effort metadata only |
| Stop | Validate the checkpoint and warn on mismatch. No forced continuation |

For non-tool events, .agent-local/last-EVENT.json stores only time, event, HEAD, current ID or null and working path count. It never marks tests or tasks complete. Synthetic tests can overwrite receipts. Hooks run no model, provider, recursive agent, full check or daemon. Command matching can miss aliases and can flag harmless text. At the AGENTS allowance thresholds save progress before stopping. Hard cutoffs can prevent all hooks. No polling, automatic credits or guaranteed restart. Resume manually from the verified records if needed.

## Verification scope

See [current evidence](TEST_PROGRESS.md). The local CLI listed the six skills. An untrusted workspace omitted hooks. A separate temporary trusted project with the same JSON exposed six untrusted definitions without parse errors. Handler fixtures used synthetic JSON. Live hook execution in a future trusted interactive session and Claude model sessions were not tested. No model, cloud, email or MCP provider was activated. Application code was outside scope. Preserve [Phase 10 evidence](PHASE_10_TEST_MATRIX.md) and repeat only invalidated checks.
