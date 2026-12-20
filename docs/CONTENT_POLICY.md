# Content Policy

## Phase 8.3 · Publication and quality control

The [direct publishing policy](DIRECT_PUBLISHING_POLICY.md) supersedes mandatory publication review. Rights and ownership declarations, academic eligibility, technical validation, entitlement checks and child safety requirements still apply. Use [Content Moderation](CONTENT_MODERATION_GUIDE.md) to investigate reports, request a correction or remove material. A report alone never removes a resource.

**Status:** Policy framework for future content operations. No content has been ingested or published.
Phase 1 contains only temporary development copy.

## 1. Principles

- Educational accuracy and learner safety come before volume.
- Use content only when the platform has the right to use it.
- Attribute creators and preserve licence/source records.
- Human review is required before publication, including for AI-assisted work.
- Keep content aligned to a specific board, academic year, class, subject and language.
- Avoid unnecessary duplication by reusing concepts across curricula.
- Make content accessible and culturally respectful.

## 2. Rights, licensing and attribution

Every asset must record:

- Source and creator/organisation.
- Licence type and licence reference.
- Attribution text.
- Territory and duration restrictions.
- Whether embedding is permitted.
- Retrieval/reference URL.
- Review and expiry dates where applicable.

Rules:

- Do not scrape, download or re-host copyrighted videos, textbooks, question banks or illustrations
  without permission.
- Prefer original content, openly licensed material, or authorized embeds.
- Keep proof of permission for third-party assets.
- Do not assume "educational use" grants unlimited rights.
- Remove or replace content when rights expire.
- Track changes to third-party terms that affect embedding.

## 3. Video embeds

- Use the official embed mechanism (for example the YouTube IFrame Player API) only where the
  creator/platform terms permit it.
- Store the provider, video ID, title, channel, licence/attribution and review status; do not store
  downloaded media.
- Do not bypass regional restrictions, ads or access controls.
- Handle unavailable/private/deleted videos with a graceful fallback and content review flag.
- Do not award XP or coins merely for watching a third-party video.
- Consider privacy-enhanced embed modes and avoid unnecessary third-party tracking of minors.
- Provide transcripts/captions where available and appropriate.

## 4. Content metadata

A publishable topic/asset should include:

- Stable IDs and curriculum references.
- Localized title and description.
- Learning objectives.
- Difficulty and estimated duration.
- Prerequisites and related concepts.
- Source/licence/attribution.
- Content language and interface-language requirements.
- Review status, reviewer, review date and notes.
- Version and academic-year applicability.
- Accessibility notes (captions, alt text, transcript).
- Publication and archival timestamps.
- Replacement/supersession links where relevant.

## 5. Review workflow

```text
Draft
  → Under review (accuracy + language + suitability)
  → Approved
  → Published
  → Archived
```

- Authors cannot approve their own content.
- Reviewers record a decision, reasons and required changes.
- Rejection returns content to draft with actionable feedback.
- Published content changes require a new review or a documented minor-edit policy.
- Assessment questions and answer keys are reviewed together.
- Translations receive a separate language review.
- Review history is retained for audit.

Suggested roles:

- **Author/teacher:** creates drafts.
- **Subject reviewer:** checks academic accuracy and alignment.
- **Language reviewer:** checks translation and readability.
- **Suitability reviewer:** checks age-appropriateness and sensitivity.
- **Administrator:** publishes, archives and manages exceptions.

One person may hold multiple roles, but self-approval should be blocked for high-stakes assessments.

## 6. AI-assisted content

- AI may draft notes, translations, questions, explanations or summaries only as a starting point.
- A qualified human must verify factual accuracy, curriculum alignment, language quality,
  age-appropriateness and answer correctness before publication.
- Do not publish AI-generated content unreviewed, even if it looks correct.
- Record which model/tool was used, the prompt category and the human reviewer.
- Do not send copyrighted or personal data to an AI provider without rights and privacy review.
- Check for hallucinated facts, biased examples, unsafe content and invented citations.
- AI-generated assessment items require independent answer validation and difficulty review.
- Keep a rollback path for content found to be wrong after publication.

## 7. Translation quality

- Translate meaning, not word-for-word syntax.
- Preserve curriculum terminology consistently through a glossary.
- Review mathematical and scientific terms with subject experts.
- Check that examples remain culturally appropriate.
- Verify layout with longer scripts and mixed-language passages.
- Mark content as unavailable rather than showing a poor machine translation.
- Keep source and translated versions linked for updates.

## 8. Assessment quality

- Every question maps to a topic/concept and a difficulty level.
- Distractors are plausible and unambiguous.
- One correct interpretation exists for auto-scored items.
- Answer keys are stored separately and reviewed.
- Avoid trivia, trick wording and cultural bias.
- Provide explanations that teach, not just reveal the answer.
- Balance question pools to reduce repeated easy rewards.
- Review assessments after learner error-pattern data is available.
- Do not reuse copyrighted question banks without permission.

## 9. Suitability and sensitivity

Prohibited content includes:

- Violence, harassment, hate, sexual content or self-harm promotion.
- Discriminatory stereotypes or communal bias.
- Political persuasion or advertising aimed at children.
- Personal data of students or teachers.
- Medical, legal or financial advice presented as fact.
- Gambling, real-money trading or unsafe challenges.
- Copyright-infringing material.
- Misleading claims about exams, results or guarantees.

Sensitive topics should be age-appropriate, factual and reviewed by a suitable expert.

## 10. Accessibility of content

- Provide captions/transcripts for video where possible.
- Write meaningful alt text for instructional images.
- Avoid text baked into images when accessible text is possible.
- Use clear heading structure and readable tables.
- Provide accessible alternatives to colour-only or drag-only activities.
- Test content with zoom, screen readers and reduced motion where relevant.

## 11. Versioning and academic years

- Content is bound to an academic year/curriculum version.
- New syllabus versions create new mappings rather than silently changing historical progress.
- Archived content remains available for audit but is not shown as current.
- Students see the version applicable to their enrolled academic year.
- Changes to published assessments are versioned; prior attempts retain their original version.

## 12. Moderation and takedown

- Provide a rights-holder and safety reporting channel before launch.
- Investigate reports promptly and preserve evidence.
- Unpublish content immediately when a credible safety or rights issue is found.
- Record the decision, actor, reason and replacement.
- Notify affected reviewers/authors through the admin workflow.
- Do not restore content without review.

## 13. Records and audit

Keep:

- Source/licence evidence.
- Review decisions and reviewer identity.
- Publication/archival timestamps.
- Content versions and assessment key versions.
- AI assistance disclosure and human approval.
- Takedown/report records.

Do not keep unnecessary personal data in content records.

## 14. Publication checklist

- [ ] Curriculum mapping complete and correct for board/year/class/subject.
- [ ] Title, description, objectives and language metadata present.
- [ ] Rights/licence/attribution recorded.
- [ ] Academic accuracy reviewed.
- [ ] Language/translation reviewed.
- [ ] Age-appropriateness reviewed.
- [ ] Accessibility checks completed.
- [ ] Assessment keys validated and separated.
- [ ] AI assistance disclosed and human-approved where applicable.
- [ ] Preview tested on mobile and desktop.
- [ ] Publication approved by an authorized administrator.
