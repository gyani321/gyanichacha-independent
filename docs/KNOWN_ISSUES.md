# Known Issues and Limitations

**Last updated:** 2026-12-10

This file records real limitations. It is not a wish list. Resolved items should be removed or marked
resolved with a date.

## Active limitations

### 1. Project resides inside the home-folder Git repository — Medium

`C:\Users\MAYUR` is a Git repository, and the project is nested inside it. The project now has its own
repository, but the parent repository may report the project directory as an untracked nested
repository or `embedded git repository` warning if someone stages it from the home folder.

**Mitigation:** Run all project Git commands inside the project directory. Do not add project files to
the home repository. No remote or push has been configured.

### 2. ESLint 10 peer-dependency warnings — Low

`create-next-app` installed ESLint 10, while some plugins inside `eslint-config-next` declare peer
support up to ESLint 9. `npm install` prints peer warnings, but `npm run lint` passes with the current
rule set.

**Risk:** A future plugin upgrade may introduce incompatibility or changed behaviour.

**Mitigation:** Keep `eslint-config-next` aligned with Next.js. Re-test lint after upgrades. Pin to
ESLint 9 only if a concrete failure appears.

### 3. Tailwind CSS pinned below the latest patch — Informational

The Next.js scaffold pinned `tailwindcss` and `@tailwindcss/turbopack` at `4.3.3`; the registry
currently offers newer patch versions. The pinned pair is mutually compatible and the build passes.

**Mitigation:** Upgrade both packages together after checking release notes. Do not mix loader and
runtime versions.

### 4. Next.js Cache Components and partial prefetching are enabled — Informational

The scaffold enabled `cacheComponents` and `partialPrefetching`. They changed prerender behaviour
(for example, rejecting `new Date()`), and future Next.js releases may adjust these APIs.

**Mitigation:** Follow the bundled Next.js 16 docs and the framework's upgrade reminders. Run the
production build after adding any time-, request- or cache-dependent code.

### 5. Firebase integration is absent — Expected

No Firebase project, emulator, SDK, rules or indexes exist. The schema in
[`DATABASE_SCHEMA.md`](DATABASE_SCHEMA.md) is proposed, not validated against Firestore.

**Impact:** No authentication, data persistence, security rules or backend functions are available.

### 6. Documentation statements about future systems — Expected

Architecture, API, security and database documents describe proposed systems. They are not evidence
that an integration exists. See [PROGRESS.md](PROGRESS.md) for implemented work.

### 7. No internationalization runtime — Expected

Language metadata exists, but `next-intl`, translation dictionaries and locale routing are not
installed. The UI is English-only.

### 8. No final design system or branding — Expected

The palette is provisional. shadcn/ui, Lucide, Framer Motion, final typography, logo and mascot are not
implemented. The landing page is not the final marketing site.

### 9. No PWA/offline support — Expected

There is no service worker, offline cache, install prompt or sync strategy. Do not advertise offline
learning.

### 10. No E2E, component, rules or accessibility automation — Expected

Only unit tests exist. Playwright, Testing Library, Firebase rules tests and axe checks are planned
for later phases.

### 11. No CI or remote repository — Expected

Validation is manual. There is no GitHub remote, pull-request pipeline or deployment workflow. Do not
push or deploy without approval.

### 12. Copyright year is a manual constant — Low

`APP_COPYRIGHT_YEAR` is fixed at 2026 because reading the clock during prerender is unstable under
Cache Components.

**Mitigation:** Update the constant when the year changes, or move to a build-time injection strategy
with tests.

### 13. Domain types require a code change for new languages/boards — Low

`LanguageCode` and `BoardId` are compile-time unions. Adding a language or board requires updating the
union and its configuration array. This is intentional type safety, but it is not a zero-code
operation.

### 14. Content availability is not dynamic — Expected

Board/language `isEnabled` flags are static configuration. There is no CMS or remote feature flag yet.

### 15. Legal and privacy review is incomplete — Launch blocker

Parental consent, data retention, DPDP obligations, AI processing, payments and grievance handling
require qualified legal review before public launch. See
[`SECURITY.md`](SECURITY.md#18-unresolved-legal-and-privacy-questions).

### 16. No dependency/secret scanning pipeline — Medium

`npm install` reported zero vulnerabilities on 2026-12-10, but there is no automated audit, secret scan
or dependency update process.

### 17. Windows-first local workflow — Low

Scripts use `&&` in npm scripts, which works through npm's Windows command shell. Cross-platform CI
behaviour has not been tested.

### 18. No favicon or social preview assets — Low

The app uses framework defaults. Final icons and Open Graph assets belong to the branding phase.

### 19. No error monitoring or analytics — Expected

There is no Sentry, analytics or performance monitoring. Adding them requires a child-data privacy
review.

### 20. No content or assessment data — Expected

There are no videos, notes, questions, quizzes, badges, rewards or leaderboard records. Any future
seed data must be synthetic and emulator-only.

## Resolved during Phase 1

- **`new Date()` prerender failure** — Replaced with `APP_COPYRIGHT_YEAR` after the production build
  failed under Cache Components.
- **Learning-stages type error** — Theme IDs now import from `@/types` instead of `@/themes`.
- **Vitest CommonJS config warning** — Renamed `vitest.config.ts` to `vitest.config.mts`.
- **`@types/node` peer conflict** — Upgraded to `^24` to match the Node 24 runtime and Vitest 5.
