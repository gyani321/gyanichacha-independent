# GyaniChacha

**Har Class Ka Smart Learning Partner**

GyaniChacha is a planned age-adaptive, multilingual and gamified learning platform for Indian
students from Class 1 to Class 12. The first public release is scoped to CBSE Classes 6–8
Mathematics and Science in English and Hindi.

> **Status:** Phase 0 and Phase 1 foundation. This repository does not yet contain Firebase,
> authentication, curriculum content, assessments, gamification, payments or AI features. The home
> page is a temporary development landing page, not the final product.

## Stack

- Next.js 16 (App Router) and React 19
- TypeScript in strict mode
- Tailwind CSS 4 via the Turbopack loader
- ESLint 10 and Prettier
- Vitest for unit tests
- Planned: Firebase, next-intl, shadcn/ui, Zustand, TanStack Query, Playwright, Gemini, Razorpay

## Local development

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. Copy `.env.example` to `.env.local` only when an integration needs
it; Phase 1 does not require any environment values.

## Scripts

| Command                | Purpose                                       |
| ---------------------- | --------------------------------------------- |
| `npm run dev`          | Start the Next.js development server          |
| `npm run build`        | Create a production build                     |
| `npm run start`        | Serve the production build                    |
| `npm run lint`         | Run ESLint                                    |
| `npm run typecheck`    | Run strict TypeScript checks (`tsc --noEmit`) |
| `npm run test`         | Run Vitest once                               |
| `npm run test:watch`   | Run Vitest in watch mode                      |
| `npm run format`       | Format the repository with Prettier           |
| `npm run format:check` | Verify formatting without writing             |
| `npm run validate`     | Lint, typecheck, test and build               |

## Project structure

```text
src/
  app/            App Router pages, layout, global styles
  components/
    layout/       Header and footer
    shared/       Reusable product-level UI
    ui/           Low-level presentation primitives
  config/         App identity, grades, boards, languages, MVP scope
  lib/            Small framework-agnostic utilities
  styles/         CSS design tokens
  themes/         Theme definitions and grade-to-theme mapping
  types/          Shared domain unions
docs/             Product, architecture, data, security and delivery docs
tests/            Vitest unit tests
```

Planned module folders (`features/`, `hooks/`, `services/`) and runtime integration folders will be
added when their first real use case arrives, not as empty placeholders.

## MVP scope configuration

MVP limits are configured in `src/config/mvp.ts` and are not hardcoded into pages. Grades, boards and
languages are defined in their respective files under `src/config/`. The grade-to-theme mapping lives
in `src/themes/grade-theme.ts` and is exhaustively checked by TypeScript plus unit tests.

## Documentation

Start with:

- [Project context](docs/PROJECT_CONTEXT.md)
- [Roadmap](docs/ROADMAP.md)
- [Progress](docs/PROGRESS.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Database schema](docs/DATABASE_SCHEMA.md)
- [Security and child privacy](docs/SECURITY.md)

The full document list is in [docs/PROJECT_CONTEXT.md](docs/PROJECT_CONTEXT.md#documentation-map).

## Security

Do not commit secrets, real student data, Firebase Admin credentials, payment secrets or AI keys.
Do not deploy or enable paid services without explicit approval. Security requirements and unresolved
legal reviews are documented in [docs/SECURITY.md](docs/SECURITY.md).

## License

License and ownership terms are to be decided by the project owner. No open-source license has been
granted yet.
