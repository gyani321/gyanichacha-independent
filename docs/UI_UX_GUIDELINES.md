# UI/UX Guidelines

**Status:** Phase 3 implemented a provisional brand and design system (see `BRAND_GUIDELINES.md`,
`DESIGN_SYSTEM.md`, `THEME_ARCHITECTURE.md`). The palette, logo and mascot remain provisional pending
final owner approval; the rules below describe the implemented system.

## 1. Design principles

- **Age-appropriate, not childish.** Respect the learner's developmental stage.
- **Learning first.** Navigation and hierarchy prioritise the next useful learning action.
- **Calm and legible.** Avoid visual noise, pop-ups and pressure tactics.
- **Accessible by default.** Keyboard, screen reader, contrast, motion and touch targets are baseline
  requirements.
- **Consistent, not uniform.** Shared tokens and components; theme-specific expression through
  configuration, not forks.
- **Trustworthy.** Clear consent, privacy controls and honest progress indicators.
- **Culturally relatable.** Indian contexts, names, examples and languages without stereotypes.

## 2. Four age-adaptive themes

| Theme               | Classes | Experience intent                                       | Gamification posture                              |
| ------------------- | ------- | ------------------------------------------------------- | ------------------------------------------------- |
| Little Explorers    | 1–3     | Soft pastels, pictures, large controls, friendly guide  | Personal achievements; no public competitive rank |
| Young Explorers     | 4–6     | Adventure maps, missions, illustrations, playful motion | Achievement collections; optional class boards    |
| Knowledge Champions | 7–9     | Modern gamified dashboard, mastery, charts, challenges  | XP, badges, optional academic leaderboards        |
| Future Achievers    | 10–12   | Focused exam preparation, planners, analysis, revision  | Minimal distraction; improvement-focused metrics  |

Themes share business logic, data access and reusable components. They are presentation
configurations, not separate applications.

### Selection rules

- Theme is selected from the student's class through `getThemeIdForGrade`.
- Missing or invalid grade routes to onboarding, not a guessed theme.
- The theme can be overridden by an explicit future class-level configuration; do not hardcode
  overrides in pages.
- Theme choice must not change authorization, assessment difficulty or reward eligibility.
- Users with reduced-motion preferences receive the same content without non-essential motion.
- Older students may prefer a quieter presentation; the system should eventually allow a
  "reduce gamification" preference without changing access.

## 3. Current design tokens

`src/styles/tokens.css` defines the Phase 3 semantic tokens. See `docs/DESIGN_SYSTEM.md` for the
component inventory and accessibility rules, and `docs/BRAND_GUIDELINES.md` for brand values.

Implemented in Phase 3:

- Permanent-for-this-phase colour palette with contrast pairs and semantic roles, plus four theme
  token sets sharing semantic names.
- Typography scale and self-hosted font loading (Plus Jakarta Sans, Inter, Noto Sans Devanagari).
- Spacing, radius, shadow and elevation scales.
- Original logo and mascot direction (provisional artwork in `public/assets/brand/`).
- Motion tokens and reduced-motion variants (CSS only; no Framer Motion).
- Dark-mode decision: not adopted in Phase 3; revisit only with owner approval.

## 4. Layout and responsive behaviour

- Mobile-first; support widths from 320 px.
- Content max width around 72–80 rem for reading-heavy screens.
- Use CSS grid/flex layouts, not fixed pixel canvases.
- Touch targets at least 44 × 44 CSS px where practical.
- Avoid horizontal scrolling except for intentional tables with accessible alternatives.
- Sticky elements must not cover focused content or browser controls.
- Support 200% zoom without loss of function.

## 5. Typography and content

- Body text should remain readable at small sizes; avoid long passages in all caps.
- Use real headings in order; do not style text to look like a heading without semantics.
- Keep sentences short for younger learners and use plain language.
- Show definitions and examples near the concept, not only in a glossary.
- Mathematical notation must use accessible markup, not images of formulas where avoidable.
- Do not rely on colour alone to convey correctness; pair with icons and text.

## 6. Colour and contrast

- Target WCAG 2.2 AA: 4.5:1 for normal text, 3:1 for large text and UI components.
- Provide visible focus indicators with at least 3:1 contrast.
- Do not use red/green alone for right/wrong answers.
- Test every theme, not only the default theme.
- Provisional brand colour is not a final decision.

## 7. Motion and interaction

- Motion communicates state or delight; it must not delay tasks.
- Respect `prefers-reduced-motion`; the current global stylesheet disables non-essential animation.
- Avoid autoplay video with sound.
- Use Framer Motion only where it adds clear value and remains accessible.
- Provide static alternatives for animated progress visuals.
- Do not use motion to create competitive pressure for younger students.

## 8. Navigation

- Primary navigation is role-aware and shallow.
- Students always have a clear route back to their current learning path.
- Parents see linked students and consent status without navigating through student UI.
- Teachers see assigned classes only.
- Admins use a separate, clearly labelled operations area.
- Do not expose links to unbuilt features as if they work.

## 9. Gamification presentation

- XP communicates growth; it does not shame slow learners.
- Coins show what can be earned and redeemed; never imply real money.
- Badges celebrate specific learning behaviours.
- Leaderboards are opt-in where age-appropriate, anonymous and improvement-aware.
- Class 1–3 should default to personal achievements, not public rank.
- Avoid loss-aversion mechanics, streak guilt and pay-to-win pressure.
- Clearly label premium benefits and reward-funded access.

## 10. Assessment UX

- Show remaining attempts, time limits and rules before starting.
- Autosave where safe; warn before leaving an in-progress timed test.
- Do not reveal answer keys during an active attempt.
- After submission, show score, explanations and next steps where allowed.
- Provide accessible alternatives to drag-and-drop or timed interactions.
- Distinguish practice (low pressure) from mock exams (exam conditions).

## 11. States and feedback

Every data-driven screen needs:

- **Loading:** skeleton or progress indicator that preserves layout.
- **Empty:** explains why there is nothing and what to do next.
- **Error:** plain-language message with a recovery action.
- **Partial:** identifies unavailable sections without failing the whole page.
- **Offline:** future PWA state; do not promise offline access before it exists.

Use inline validation for forms and preserve user input on errors. Never silently discard an answer.

## 12. Forms and consent

- Ask for the minimum data needed.
- Explain why sensitive data is requested.
- Use age-appropriate language.
- Parental consent screens must be clear, versioned and auditable.
- Do not pre-check consent boxes.
- Provide a way to withdraw consent and delete an account.
- Payment controls for minors belong to the parent/guardian flow.

## 13. Language and localization

- Interface language and content language are separate selectors.
- Persist both preferences; do not derive one from the other automatically.
- Fall back visibly: tell the user when content is unavailable in their chosen language.
- Ensure layouts tolerate longer Hindi/Marathi/Gujarati strings.
- Use locale-aware number and date formatting.
- Do not mix languages inside a single sentence unless it is an intentional glossary term.
- Set `lang` attributes correctly for mixed-language passages.

## 14. Accessibility checklist

- Semantic landmarks and heading order.
- Keyboard-operable controls and menus.
- Visible focus, skip link and no keyboard traps.
- Alt text for meaningful images; empty alt for decoration.
- Captions/transcripts for educational video where available.
- Sufficient contrast in every theme.
- Reduced-motion support.
- Form labels, error association and instructions.
- Screen-reader announcements for async status changes.
- No time limit without an accessible extension mechanism where legally required.

## 15. Phase 1 landing-page constraints

The current home page is a development preview. It must:

- Identify the project and tagline.
- State that the platform is under development.
- Avoid fake login, fake dashboards, fake testimonials or fake pricing.
- Avoid final logo/mascot claims.
- Remain responsive and accessible.

The final marketing site and product dashboards are later-phase work.
