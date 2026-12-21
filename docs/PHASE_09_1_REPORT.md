# Phase 9.1 · AI Tutor Foundation

2026-12-20 · Locally verified. Lint, strict type checks, 236 unit tests, authenticated tutor probes, Chrome and the 209-page build passed. The 20 Firebase tests passed across two runs, including a focused retry of four rules cases. The working tree opened clean at f203fa3b0560d1e512cbcf6e17d61fe220734ea8. This HEAD already contained the Phase 8.3 work described as uncommitted in the earlier checkpoint. Existing direct publication, private edits, version history and administrative moderation remain in place.

## Student experience

The authenticated lesson action opens a tutor workspace with academic context, seven modes, prompts, simple mathematical notation, source links and bounded conversations. The educational assistant is explicitly a local simulation. It selects approved excerpts and study prompts. It cannot independently solve arbitrary problems, verify a textbook or translate passages. English, Hindi and Hinglish guidance accompanies the original source. Practice stays outside the Question Bank. Recommendations use learning records separately from simulation text.

## Access and administration

The [architecture](AI_TUTOR_ARCHITECTURE.md) reuses the student identity, current publication and membership services. The transaction checks the live pointer, revision header, academic hierarchy, entitlement and hold before reading blocks. It checks these again on history access. Any open attempt pauses assistance. Where authorized, only an aggregate score from a matching released assessment is used. See [security](AI_TUTOR_SECURITY_MODEL.md).

The Super Admin workspace exposes isolated simulation controls, mode selection, plan-based daily limits, question length, retention and aggregate usage and error counts. Safety restrictions cannot be switched off. The [usage guide](AI_USAGE_AND_COST_CONTROLS.md) explains UTC accounting, duplicate protection and lazy retention. No hosted provider is configured. Accounts, curricula, grades, rewards and payment records are never changed by tutor requests.

## Evidence and handoff

See the [verification matrix](PHASE_09_1_TEST_MATRIX.md) for commands, failures, reruns and five screenshots. The provider gate defaults to off. Running tutor verification opts in only inside a disposable demo harness. Local test values are illustrative. No live Firebase mutation, external model, paid API, real minor, provider credential, commit, push or deployment was used.

The [Phase 9 tracker](PHASE_09_TRACKER.md) links each workstream. Owner-side hosted acceptance remains separate. Before Phase 9.2, review the [integration requirements](AI_PROVIDER_INTEGRATION_GUIDE.md), especially privacy and content rights, model evaluation, safety escalation, budget reservations, deletion and release authorization. No Phase 9.2 implementation is included.
