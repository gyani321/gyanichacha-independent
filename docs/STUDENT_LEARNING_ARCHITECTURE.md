# Student Learning Architecture (Phase 6)

## Data flow

```text
Admin CMS ──review──► published revision ──► publishedContent projection
        │                      │
        │                      └─ bodies (blocks, video refs) stay on the
        │                         immutable published contentRevisions doc
Student ─► trusted backend (Next API on Spark / emulator callables)
        ─► resolveLearner() ─► eligible curricula ─► structure + published
           projection ─► published revision bodies (sanitized projection)
        ─► learningProgress / learningBookmarks / learnerState
```

No duplicated curriculum or CMS records. Students never read Firestore
directly for learning data (Admin SDK bypasses rules, so every handler
re-authorizes).

## Authorization (`resolveLearner`, every handler)

1. `assertBackendAccountAccess` (staging membership in cloud; emulator pass).
2. Verified email; provisioned `users/{uid}`; `accountStatus === "active"`.
3. Role student → own profile (`learnerId` must be absent or self);
   role parent → `learnerId` required + transaction re-check of link +
   granted/unexpired consent + active profile (guardian fixtures).
4. Profile exists with onboarding `complete`; board/grade/stream from the
   profile — never from client input.
5. Every content/structure read re-validates the full parent chain:
   curriculum (board+grade+stream match, not archived) → subject in
   curriculum → chapter in curriculum (+subject) → topic in chapter →
   `publishedContent` projection → revision `status === "published"`.

Denials are `permission-denied` / `not-found` with no content leakage;
dashboard-style discriminated statuses are kept for the dashboard summary.

## Eligibility & language

- Structure: archived excluded at all levels (see tracker decision).
- Content: only items present in `publishedContent` whose revision is still
  `published`. Drafts, submitted/under-review, rejected, changes-requested,
  unpublished and superseded revisions are invisible.
- Language: when the profile has `preferredContentLanguages`, only matching
  `language` content is listed/counts; empty preference = all languages.
- Types served: `lesson`, `video`, `note`, `resource`. `question` and
  `question-set` are withheld until Phase 7 (no answer keys served, ever).

## Completion model (summary; see LEARNING_PROGRESS_MODEL.md)

Required = lesson + video. Topic complete ⇔ ≥1 required resource published
for the topic and all required resources completed **against the currently
published revision**. Chapter/subject aggregate over completable
topics/chapters only. Percentages are counts, never mastery scores.

## Performance / Spark

Equality-only bounded queries (curricula by boardId; chapters by
curriculumId; topics by chapterId; published by topicId/curriculumId;
progress/bookmarks by profileId field), in-memory deterministic sorts,
hard caps (documented per endpoint) with `truncated` flags, metadata-only
list responses, bodies loaded only in the resource-detail endpoint.
Representative journey cost is estimated in PHASE_06_REPORT.md.
