# Content Creation Guide — GyaniChacha (Phase 5J.4)

## Phase 8.3 · From draft to published update

Choose **Create content** or **Create Multiple Questions**. Set the academic context and title, add material, preview and save unfinished work privately. Authorized publishers may confirm **Publish** from the editor. To finish a published lesson later use **Edit → Save Draft → Continue Editing → Publish Update** on the same record. See [editing and revision history](CONTENT_EDITING_AND_REVISION_GUIDE.md). The [current policy](DIRECT_PUBLISHING_POLICY.md) replaces earlier approval requirements.

How to create learning content that students will eventually see, in the
order a teacher would naturally work. All paths end at a **draft**; nothing
is public until it passes review and a Super Admin publishes it.

## 1. Make sure the topic exists

Content lives under Board → Class → (Stream) → Subject → Chapter → Topic in
**Curriculum**. If the folder doesn't exist, create it there first
(+ Add class / + Add stream (11–12) / + Add subject / + Create chapter /
+ Create topic). Creating content from a topic row skips location picking.

## 2. Create the content

**From the topic (easiest):** expand the topic in Curriculum → **+ Add
content** → pick the type. The board/class/subject/chapter/topic are
already set — you cannot accidentally file it in the wrong place.

**From Content Studio:** **Create content** → choose type → choose the
academic location with the cascade selectors → fill in the form.

### Written lessons (recommended default)

- Title (English required, Hindi in Advanced) + learning language.
- Blocks: Heading (H2/H3), Paragraph, List (one item per line), Quote,
  Code, Math, Table (cells separated by `|`), Link (https only).
- **Student preview** at the bottom shows exactly how it will render.
- Plain structured blocks only — no HTML/scripts can be pasted in.
- Save draft as you go; the form warns about unsaved changes and stamps
  “Last saved …”. Publishing a lesson needs no file upload, so it works
  fully on Spark.

### Videos

External YouTube only on Spark: paste a `youtube.com`/`youtu.be` link
(embed code is rejected). Direct MP4/WebM upload appears only where Cloud
Storage is available (local emulator / future Blaze). Videos are linked,
never downloaded or rehosted.

### Notes & resources (files)

PDF/image worksheets and diagrams need Cloud Storage (emulator locally;
Blaze in cloud). On Spark the upload control explains this instead of
failing silently — use a written lesson meanwhile.

### Questions

Pick one of the seven types; the form shows only that type's fields
(options + correct marking for MCQ, true/false, numeric + tolerance,
fill-blank alternatives, model answer for short/long answer). Statement
uniqueness per curriculum is enforced (duplicates are rejected at save).
Answer keys are stored separately and only shown to authorized roles.

## 3. Save, submit, review, publish

1. **Save draft** — only you (and editors) can see drafts.
2. **Submit for review** — a reviewer (not you) checks the exact revision:
   Start review → Approve / Request changes (with a comment) / Reject.
3. **Publish** (Super Admin, Approved tab) — check the preflight lines
   (parent curriculum status, required files). Publishing freezes that
   revision; edits create a new revision, never overwrite published work.
4. **Unpublish** needs a reason and is audit-logged.

Changed your mind mid-draft? Edit reopens the draft with everything
filled in (including, for questions, the answer key if you're authorized).
Archiving is guarded: content other things depend on can't be archived
until the dependents are handled.

## 4. Bulk routes

- **Per subject:** paste chapter titles (one per line, optional
  `English | Hindi`) or upload the structured CSV (template provided) —
  preview + dry-run first, always drafts.
- **Per chapter:** paste topic titles the same way.
- **Import & Export page:** bulk CSV/JSON for chapters, topics, videos,
  notes, questions with dry-run, duplicate detection and per-row results;
  plus a one-click structure CSV export for backup/review.

## 5. What to never worry about

Slugs/IDs, curriculum mapping documents, ordering defaults, timestamps and
“who created this” are assigned by the server. Your job is only: right
folder, clear title, honest content, rights declaration. If the server
refuses something, read the message — it names the exact problem (scope,
duplicate, missing file, unpublished parent) and your entries are kept.
