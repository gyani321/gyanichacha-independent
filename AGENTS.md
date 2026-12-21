# GyaniChacha · project instructions

Work only on the current owner-approved task. Phase 11 is locally complete. Phase 12 covers the isolated Flutter student client. AI phases 9.2 and 9.3 are on hold. Do not go beyond Phase 12, advance the roadmap or activate providers without separate approval. Resolve conflicting project instructions with the owner. Preserve unfamiliar and uncommitted work. Never automatically reset, clean, stash, commit, rewrite history, create remotes, push or deploy.

## Permanent recovery protocol

- On start or resume read applicable AGENTS files, then docs/ACTIVE_TASK.md, CHECKPOINT.md, RESUME.md and TEST_PROGRESS.md in that order (current records, earlier evidence as relevant). Run `node scripts/agent.mjs status` and `node scripts/agent.mjs recovery`. Inspect actual staged, unstaged and untracked work. Reconcile discrepancies using timestamps, source and logs before relying on a checkpoint.
- Save the complete approved specification before implementation. Keep a checklist, HEAD, changes, decisions, failures, evidence, remaining work, services/ports/PIDs, restrictions and exact next action. Prepare all four records before atomic per-file replacement and verify a shared ID. Refresh before major work or heavy checks, after each module, important result or fix, when blocked, before compaction where possible and before stopping. Follow the release-checkpoint skill. Keep secrets and temporary archives out of Git.
- Preserve supported Goals across interruptions. With known allowance below 25% finish the current small module, below 15% avoid large work and expensive runs, below 10% immediately save, clean up owned services and pause. Otherwise save frequently. Resume the first incomplete step. Never equate exhaustion with completion or bypass limits.
- Use only relevant skills and module references. Verify prior evidence and rerun only invalidated checks. Default to one agent. Use sequential workers, bounded JVM and disposable emulators. Preserve persistent data and stop only services you started. See [workflow](docs/DEVELOPMENT_WORKFLOW_OPTIMIZATION.md).

## Engineering boundaries

- Next.js App Router, React Server Components by default, client boundaries only for interaction or browser APIs. Strict TypeScript, no suppressed errors or undocumented any. Reuse services and components, configuration-driven curriculum, themes and business rules. Check compatibility and peers before essential dependencies. Preserve approved forest, ivory, copper and sage, four learner experiences, English/Hindi, keyboard access, visible focus, contrast, reduced motion and responsive states.
- Firebase Spark and Render Free. Trusted allowlisted Next.js backend, deny direct production Firestore. Validate all inputs, identity, active account, staging, role, scope, consent, current publication, moderation and entitlement on the server. Never trust client privileges, grades, rewards, membership or payment claims. Protect answers, private student data, credentials and tokens. Preserve adult-only staging. Unresolved privacy, child-safety and legal issues block launch.
- Synthetic fixtures only. No live projects, mutations, billing, paid APIs, external services, production domains or deployment without explicit authorization. Keep secrets local in ignored env files, only empty examples in Git, never public-prefixed secrets. Follow [security](docs/SECURITY.md).
- Cover business logic and fixes with tests. Include loading, error and empty states. Verify lint, strict types, applicable tests and production build or record exact blockers. Claim only exercised results. Record meaningful decisions, progress, changelog, issues, tracker and handover at phase close. Never report simulations as live.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
