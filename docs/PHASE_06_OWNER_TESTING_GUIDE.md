# Phase 6 Owner Testing Guide

Everything below runs **locally in the emulator** (`demo-gyanichacha`).
No cloud writes, billing, or deploys are involved. Real cloud acceptance
remains a separate owner session (approved adult staging only).

## 1. Start the environment

```bash
npm run firebase:emulators   # terminal 1 (persistent emulator data)
npm run dev:local            # terminal 2 → http://localhost:3001
```

Optional: seed the deterministic learning fixture (adds the
“Learning Drive Board”, grade 7, subject *Counting Drive*, one chapter,
one topic, a published lesson + YouTube video + summary note):

```bash
node scripts/seed-learning-fixture.mjs
```

## 2. Student journey (manual, ~5 minutes)

1. **Register** a new adult account (single 18+ checkbox) and verify the
   email (emulator: open the verification link from the Auth emulator UI,
   or the link printed in the emulators terminal).
2. **Onboarding**: choose *Learning Drive Board* → class **7** → English.
   You land on your dashboard.
3. **Dashboard**: you should see *Counting Drive* with real counts
   (0 of 2 completed), a Continue-learning empty state, and **no**
   XP/coins/achievements.
4. Open **My Subjects → Counting Drive → Getting Started Drive** (expand)
   → **Counting Basics Drive → View lessons**.
5. Open *Counting Basics Lesson*: headings/lists render; tap **Bookmark**,
   then **Mark as complete** (green Completed badge appears).
6. Open *Counting Video Drive*: the YouTube embed plays in-page; the
   “Watch on the provider site” link also works.
7. **Bookmarks** shows the lesson. **Learning Activity** shows the opened/
   completed entries.
8. Log out, log back in: dashboard still shows the subject with
   “1 of 2 completed”, and Bookmarks still lists the lesson.
9. Switch the interface language to हिन्दी (top right): subjects page
   renders in Hindi.

## 3. Admin-to-student check (existing CMS, no code changes)

1. Sign in as Super Admin → **Curriculum Explorer**: confirm the seeded
   board/class/subject/chapter/topic (or create your own).
2. **Content Studio**: create a lesson for that topic; submit for review.
3. Sign in as a reviewer (separate account): **Review & Publish** → start
   review → approve. A super-admin then **publishes** it.
4. As the student above: refresh — the new lesson appears under the topic
   without any deploys.
5. Edit flow: open the published lesson in Content Studio, use *Edit*
   (creates a new draft revision), change text, save draft — student
   still sees the old text. Submit → approve → publish — student now
   sees the new text.
6. **Unpublish** it: the student gets “This lesson is not available” and
   any bookmark shows as unavailable.

## 4. Automated drives (optional)

```bash
node scripts/learning-check.mjs http://localhost:3001 docs/screenshots/phase6
node scripts/auth-check.mjs http://localhost:3001 docs/screenshots/phase6-auth
node scripts/onboarding-check.mjs http://localhost:3001 docs/screenshots/phase6-onboarding
```

Expected: learning 15/15, auth 15/15, onboarding 7/7.

## 5. What to expect / not expect

- File resources (PDF/image uploads) show an unavailable explanation in
  cloud testing (Spark has no Storage); text lessons and YouTube videos
  work everywhere. Locally, uploaded files play via short-lived emulator
  links.
- No XP, coins, badges, leaderboards, quizzes or streaks anywhere —
  Phase 7 territory.
- Public `/preview` pages remain synthetic demonstrations, clearly
  labelled; authenticated pages never link to them.
