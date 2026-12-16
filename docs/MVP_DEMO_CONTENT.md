# MVP Demonstration Content (Phase 6.1, Task 11)

Goal: one eligible board+class a student tester can onboard into, with a
subject, chapter, two topics, original written material, and an approved
external video — all published through the real CMS workflow. **Nothing is
auto-imported into the real project by the agent.** The owner creates this
in the hosted admin UI (or reuses existing live records from earlier owner
testing — check Curriculum Explorer first and reuse where eligible).

All lesson text below is original demo copy written for this guide; no
textbook content is reproduced. The video is a placeholder reference to a
well-known public YouTube video ID (`dQw4w9WgXcQ`) used by existing test
fixtures — **replace it with a video you have rights/permission to link**
before the client demo, via CMS edit → new revision → publish.

## Manual creation steps (hosted admin UI, ~15 minutes)

Prerequisite: an eligible board+class exists (or create via
Educational Boards / Curriculum Explorer), and a student tester whose
onboarding board/class match.

1. **Curriculum Explorer**: Board (existing, e.g. CBSE) → Class (e.g. 7) →
   **+ Add subject** “Number Sense” → open subject → **+ Add chapter**
   “Getting Started” → open chapter → **+ Add topic** “Counting Basics”
   and a second topic “Comparing Numbers”.
2. **Content Studio → Create content → Written lesson**:
   - Topic: Counting Basics · Language: English · Difficulty: Foundation
   - Title: “Counting Basics Lesson”
   - Ownership declaration: “Original lesson written by me for classroom demonstration; I hold rights to share it.”
   - Blocks: Heading “Counting” → Paragraph
     “Numbers help us count objects around us, one by one. Touch each object as you count it so none are missed or counted twice.”
     → List: one / two / three / four / five
     → Paragraph “Try it now: count the chairs in your classroom slowly, touching each chair once.”
   - Save draft → **Submit for review**.
3. **Content Studio → Create content → Video**:
   - Same topic · Source: External (YouTube) · URL: your permitted video link
   - Title: “Counting Video” · same ownership declaration → Save → Submit.
4. (Optional) **Notes & resources**: a written summary note (no file upload
   needed on Spark — use the lesson's blocks instead of a PDF for the demo).
5. **Review & Publish** (reviewer account): Start review → Approve both.
6. **Review & Publish** (Super Admin): Publish both. Confirm each shows
   “Published”.
7. Second topic: author one more short lesson for “Comparing Numbers”
   (original text: “When comparing numbers, the bigger number counts further along the number line…”) and publish the same way.

## Import template (optional, existing CMS bulk import)

Content Studio → Import & Export accepts CSV/JSON rows for **draft**
content revisions (validated dry-run first). Use the in-app template
download from the Import page; imported rows still need review + publish.
Structure CSV export also exists there for curriculum data. No script or
direct database writes are needed — and none should be run against the
real project by automation.

## Verify the demo as a student

New tester registration → staging approval (Users & Access) → onboarding
(board/class above) → dashboard shows the subject → open both topics'
lessons → bookmark + complete one → log out/in → progress persists.
Unpublish one item afterwards if you want to demo the denial state.
