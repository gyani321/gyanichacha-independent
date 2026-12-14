# Cloud Rollback Plan — Phase 5B.1F (prepared, not executed)

**Principle:** every deploy step is reversible from version control + Console snapshots.
Save evidence (command outputs, Console screenshots) **outside Git** before each phase.

## 1. Before any deploy (snapshot checklist)

- [ ] Git tag/commit of the exact source being deployed (owner commits — agents do not).
- [ ] Export current Firestore rules/indexes text (Console or `firebase firestore:rules:get`/`indexes` where available) to a dated local folder outside the repo.
- [ ] Record deployed Functions list + versions (`functions:list`) and App Check settings screenshots.
- [ ] Record Auth providers/domains/templates screenshots.
- [ ] Confirm budget alerts active; note the emergency contacts/channel.

## 2. Rollback by layer

| Layer                   | Trigger example                           | Rollback action                                                                                                                                                                                                                                                            |
| ----------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Firestore rules/indexes | App suddenly denied/allowed wrongly       | Redeploy prior rules/indexes files from git: `npx firebase deploy --project gyanichacha-913e9 --only firestore:rules,firestore:indexes` and verify with a tester sign-in                                                                                                   |
| Functions               | Callable errors after deploy              | Redeploy previous build: checkout prior tag in a clean worktree, `npm run functions:build`, `npx firebase deploy --project gyanichacha-913e9 --only functions`. Emergency stop: set maxInstances=0 redeploy or disable below                                               |
| App Check enforcement   | Legit users blocked (`app:INVALID` spike) | Flip `enforceAppCheck` back to `false` for affected groups and redeploy functions only; tokens remain monitor-only                                                                                                                                                         |
| Auth config             | Emails/links broken                       | Revert template action URLs/domains from screenshots; disable the broken provider in Console as last resort                                                                                                                                                                |
| Staging data            | Bad seed data                             | Delete only the curated test documents created during staging init (IDs recorded at seed time); never bulk-delete collections without owner confirmation                                                                                                                   |
| Cost runaway            | Billing alert spike                       | 1) Identify SKU in Billing reports. 2) Reduce maxInstances / redeploy with caps. 3) Restrict IAM (`firebase` project roles) or disable offending callables. 4) As last resort owner downgrades billing in Console (note: downgrade pauses Functions, does not delete data) |
| Admin bootstrap mistake | Wrong role granted                        | Re-run bootstrap design’s inverse (reviewed script change): set claim/doc back via ADC by owner-approved operator; audit entry records correction                                                                                                                          |

## 3. Verification after rollback

- `healthCheck` + one read + one write callable (tester accounts only) succeed.
- A negative test still denies (student → admin callable) — rollback must not widen access.
- Billing report reviewed; incident note added to `docs/KNOWN_ISSUES.md` with dates/evidence.

## 4. What rollback does NOT cover

- Emails already sent, accounts already created in cloud Auth (disable/delete individually in
  Console by the owner), and costs already incurred. Prevention (dry-runs, monitor-first App
  Check, staged deploys) is the primary control; rollback is the contingency.
