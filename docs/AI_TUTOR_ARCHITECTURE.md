# Curriculum tutor · Phase 9.1

The student shell exposes /tutor in both locales and links from text-based learning pages. The lesson ID is a selection hint. The server resolves the signed-in adult, board, grade, stream, languages and published hierarchy. A student can change the lesson, study mode and reply language. Each thread is pinned to one source and revision. History titles use time and mode. Fraction and exponent display is limited to simple numeric forms.

## Request path

1. The existing callable transport reaches the authenticated Spark allowlist. The same Functions handlers serve the Next backend. The browser harness bridges local callable traffic to Next. Hosted student discovery returns offline and hosted configuration is read-only.
2. In functions/src/modules/tutor/context.ts the transaction checks account and attempt state. Catalogue discovery considers up to 12 board/grade curricula and 16 lesson, note or resource projections per curriculum, returning up to 16 choices plus a requested eligible source. This is a bounded sample. A direct lesson selection can reach a source outside that sample. No vector store or file download.
3. Check the current pointer and header before projecting the selected revision's text. Up to eight short, filtered references from the first 20 blocks, descriptions and topic information support an extractive simulation. Subject, chapter and topic are academic context. No external URLs are followed. Link targets are internal lesson IDs.
4. The provider contract accepts fixed instructions, one question, academic context and separate reference strings. It returns structured text, a practice flag and optional usage. Future streaming is an interface only. The mock picks a matching sentence or fallback and a mode-specific study prompt. It adds reasoning guidance above grade five. Source quotations stay in their original language. This is a deterministic exercise, without reasoning, factual verification or external memory.
5. A current in-progress lesson suggests resuming. Otherwise a released topic score below 50% suggests review, or a selected note suggests rereading. The score is one sample from at most five graded records, never a mastery estimate. These cues are separate from the simulated text. No official question, answer, completion, grade, timer, XP or currency write occurs.

See [access and privacy](AI_TUTOR_SECURITY_MODEL.md), [limits](AI_USAGE_AND_COST_CONTROLS.md) and [provider prerequisites](AI_PROVIDER_INTEGRATION_GUIDE.md).
