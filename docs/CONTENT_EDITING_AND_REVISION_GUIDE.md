# Editing published material and managing revisions

Open **Content Studio** for lessons, videos, notes and resources, **Question Bank** for questions and sets, or **Assessments** for quizzes and tests. Contributors use the matching tools in Contributor Studio. Find the original title or content ID and choose **Edit**. Use **Continue Editing** if someone already saved changes.

## Finish an incomplete lesson

Suppose half a lesson on equivalent fractions is already visible. The topic, lesson link and existing progress should stay connected to the same resource.

1. Open the lesson. Check its publication status, revision number and last save time.
2. Keep the original explanation. Add a heading, a worked example and a practice exercise with **Add block**. Select the block type and use the arrows to reorder the blocks. Use a separate line for each list item or table row and a vertical bar between table cells. You can also add supported links, math, quotations and code.
3. Use **Student preview** to check the layout. Add an optional change summary. Check the title, language, academic location and ownership or licence declaration.
4. If the lesson is ready, choose **Publish Update** and confirm. A new immutable publication replaces the active version for eligible learners. The previous version remains in **Revision History**.
5. To finish later, choose **Save Draft**. The list shows **Published — unpublished changes available.** A learner still sees the earlier lesson. Return after signing in again, choose **Continue Editing**, then preview and publish the completed update.

Use **Preview Published Version** and **Preview Draft** to compare versions. **Discard Unpublished Changes** requires confirmation and keeps the live version. A new resource created with **Duplicate** has a separate identity. Do not use it to finish a lesson.

## Take a serious error offline

Choose **Content actions → Unpublish and Edit**. Enter a factual reason of 3–1,000 characters and confirm immediate removal. Edit, preview and choose **Republish**. You can also unpublish without opening the editor. When a Super Admin has placed a hold, the author can prepare corrections. A Super Admin must clear the hold before anyone publishes. See [moderation](CONTENT_MODERATION_GUIDE.md).

To retire material, choose **Archive**. A published item must leave delivery first. Choose **Restore as draft** to work on an archived item. Restoration keeps it private. To recover earlier material, open **Revision History**, preview the relevant version and choose **Restore as new draft**. Finish or discard any other private draft before restoring an older version. Check current question references and access policy before publishing.

## Drafts and conflicts

- Choose the correct curriculum before the first save. A title and safe academic location are needed even for a partial draft. Publication additionally validates the content, current permissions, private keys, published dependencies and files as applicable.
- On material forms, select **Autosave this draft after 20 seconds of inactivity** for a private save after an idle interval. The editor skips unchanged work and stops automatic retries after a failure. Question batches, sets and assessments use explicit saves. Always check the save indicator before leaving.
- If the connection fails, keep the page open and retry. The editor retains unsaved fields in the open tab. Closing a tab without a confirmed save can lose those fields. New drafts and updates carry request identifiers so retrying an unchanged request does not fork another copy.
- If another session saved first, the server refuses the stale write. Keep the open tab, copy your unsaved edits, reopen the newest draft and merge your changes before saving. Do not overwrite a colleague's newer changes.
- The stable content type, curriculum and author survive updates. Adjust the remaining academic fields only where enabled. Check **Membership** for the effective policy. Only an authorized Super Admin can explicitly change it there.

## Content-specific checks

| Material | Before publication |
| --- | --- |
| Video | Check the YouTube URL, description and duration. Preserve verified uploads. |
| Notes and resources | Use text blocks for revision notes, summaries and formula sheets. A file-based item needs a verified matching asset. Hosted Spark has no new upload path. |
| Questions | Check the statement, type, options, correct choice or value, accepted answers, model answer, explanation, marks, language and difficulty. Fill-in alternatives use separate lines. The student preview omits the key. |
| Batches | Set shared context and ownership. Override academic details per row when needed. Save all unfinished drafts or publish selected valid questions. Check each row for errors and retry the unfinished rows. |
| Question sets | Select current published questions, order them and check marks. Remove unavailable references and reselect the current version. |
| Assessments | Check published question versions, marks, pass threshold, negative marking, timer, attempts and result visibility. Replacing a question requires updating its assessment before new attempts use it. |

An existing attempt retains the question versions, timing, marks and grading rules used at start. Historical results are not recalculated when a new key is published. A new resource revision can require completion again. The same learning event or correct question does not earn a second reward solely because the revision changed.

See the [action matrix](CMS_CONTENT_LIFECYCLE.md), [publishing permissions](DIRECT_PUBLISHING_POLICY.md) and [local evidence](PHASE_08_3_TEST_MATRIX.md).
