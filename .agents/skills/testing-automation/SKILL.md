---
name: testing-automation
description: Select and run bounded local checks, diagnose failures or verify emulator and browser regressions.
---

1. Match changed contracts and dependencies to prior evidence. Run node scripts/agent.mjs plan for the command map. Do not repeat a valid suite solely for a new session.
2. Prefer node scripts/agent.mjs test tests/i18n/messages.test.ts or another explicit unit file. Use node scripts/agent.mjs summary <run> for a recorded result. Inspect only relevant redacted local failure lines. Cover edge cases before widening.
3. For application changes account for npm run lint, npm run typecheck (includes Functions), serial units and hosted build. Run node scripts/agent.mjs services before emulator work. Follow docs/PHASE_10_REPORT.md for disposable demo configuration and Playwright. Build once per invalidation, then run one matching mode at a time. Regression includes hosted rules.
4. Do not reset persistent data, kill by port or use broad process termination. Use the runner's own shutdown. Verify released ports and report any survivors. Save PASS, FAIL, BLOCKED and NOT TESTED with commands, scope and rerun outcomes.
