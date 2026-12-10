# Project Vision

**Status:** Proposed product vision. The owner has approved the direction; detailed feature and
brand decisions still require approval.

## Vision statement

Create an intelligent, personalized, multilingual and gamified education ecosystem where Indian
students can understand academic concepts, practise deliberately, participate in fair academic
competitions, see their progress and earn rewards that unlock further learning.

GyaniChacha should become a digital learning companion that grows with a student from Class 1 to
Class 12, rather than a collection of videos.

## Mission

Make structured, curriculum-aligned learning engaging and affordable for every Indian student,
while giving parents and teachers trustworthy visibility into progress and giving schools a scalable
digital learning partner.

## Problem

Indian students and families face several recurring problems:

- Learning resources are fragmented across videos, PDFs, coaching notes and messaging groups.
- Content is rarely mapped cleanly to board, class, academic year and language.
- Practice is often unstructured, and mistakes are not turned into a learning plan.
- Existing gamification can reward time spent or repeated easy tasks instead of understanding.
- Parents lack a simple, privacy-respecting view of their child's academic progress.
- Teachers and schools lack affordable tools for assignments, assessment and intervention.
- Premium learning is often priced out of reach for many families.
- Most platforms are designed for one age group and do not adapt to how younger and older students
  learn differently.

## Target users

| User                   | Primary need                                                         |
| ---------------------- | -------------------------------------------------------------------- |
| Students, Classes 1–12 | Understand concepts, practise, revise and track progress             |
| Parents / guardians    | Consent, oversight, progress visibility and subscription control     |
| Teachers               | Assign learning, create assessments and review performance           |
| Content reviewers      | Verify academic accuracy, language quality and suitability           |
| Administrators         | Operate curriculum, users, rewards, moderation and platform settings |
| Schools / institutions | Future bulk onboarding and reporting (not in the first release)      |

## Product promise

1. **Structured before entertaining.** Every video, note and question belongs to a curriculum path.
2. **Age-appropriate by design.** The same platform presents differently for a 6-year-old and a
   16-year-old without splitting into four applications.
3. **Practice that changes behaviour.** Mistakes feed a personal notebook and revision plan.
4. **Fair gamification.** XP and GyaniCoins are earned for verified learning, not passive watching or
   repeated trivial tasks.
5. **Language access.** Interface language and content language are independent preferences.
6. **Trustworthy for minors.** Privacy, consent, moderation and server-side authority are product
   requirements, not afterthoughts.

## Differentiators

- Four age-adaptive experience systems backed by shared business logic and design tokens.
- Reusable concept library so fractions, for example, can appear in multiple classes, boards and
  difficulty levels without duplicating source content.
- Improvement-aware leaderboards and age-appropriate participation controls.
- Unified entitlement architecture for paid premium and reward-earned premium access.
- Smart mistake notebook and study planner connected to actual assessment evidence.
- India-first curriculum, language and payment assumptions, with a future Flutter application.

## Product principles

- Learning outcomes over vanity engagement metrics.
- Clarity over decoration; accessibility is part of quality.
- Server authority for scores, rewards, roles, entitlements and payments.
- Data minimization for minors.
- Configuration over hardcoded rules.
- Gradual expansion: architecture supports Classes 1–12 and many boards from day one, while the
  first release stays intentionally narrow.
- No behavioural advertising directed at children.
- Human review before AI-generated educational content is published.

## Long-term ecosystem

```text
Student web + mobile apps
        |
Curriculum and content platform
        |
Assessments, progress and mistake analysis
        |
Gamification (XP, GyaniCoins, badges, leaderboards)
        |
Rewards and premium entitlements
        |
Parent, teacher, reviewer and admin portals
        |
School / institutional integrations and reporting
```

## Success metrics

Metrics will be defined with the owner before launch. Candidate categories:

- **Learning:** concept mastery, assessment improvement, mistake recurrence reduction.
- **Content:** published topic coverage per class/subject, review turnaround, translation coverage.
- **Engagement:** weekly active learners, completed practice sessions, planner adherence.
- **Retention:** cohort retention by class and subject.
- **Trust:** consent completion, privacy requests resolved, moderation response time, incidents.
- **Commercial:** free-to-premium conversion, reward redemption, school pipeline (future).

Avoid optimising for raw screen time or video views.

## Non-goals for the first release

- Complete Classes 1–12 content catalogue.
- All Indian boards and all regional languages.
- Final logo, mascot illustration or permanent brand palette.
- Native Android/iOS applications.
- School ERP integrations.
- Live classes, social feeds or unrestricted chat.
- Advertising.
- AI-generated content published without human review.

## Brand direction

GyaniChacha should feel friendly, intelligent, trustworthy, encouraging, accessible, modern and
culturally relatable. The mascot concept is a friendly educational mentor, but the logo, mascot
artwork and permanent palette are deferred to the dedicated branding phase. The current palette is
provisional.

## Related documents

- [Requirements](REQUIREMENTS.md)
- [Features](FEATURES.md)
- [UI/UX guidelines](UI_UX_GUIDELINES.md)
- [Roadmap](ROADMAP.md)
