# Contributing to GyaniChacha

Thank you for helping make multilingual education more accessible. Meaningful
contributions include fixes, automated tests, accessibility improvements,
translation quality, reusable assessment and progress logic, and clearer
developer documentation. The project is under development; do not represent it
as a production-ready service.

## Choose a task

1. Search existing issues before opening a new report.
2. Describe the user need, expected behavior, and proposed scope before starting
   a major change. Label proposed work as such.
3. For security vulnerabilities, follow [the security policy](SECURITY.md)
   rather than posting credentials, student data, or exploitable details publicly.
4. For project roadmap, provider changes, or deployment, get maintainer approval.

## Local development

Use Node.js 24 where available (see package.json for the minimum), npm, and Java
22+ if running Firebase emulators. Read [README.md](README.md) and
[AGENTS.md](AGENTS.md) before changing code.

```sh
npm ci
npm --prefix functions ci
npm run lint
npm run typecheck
npm run test
npm run functions:build
```

Use only synthetic local/emulator data. Do not test against production, activate
paid capabilities, expose credentials, create real student accounts, or weaken
consent, entitlement, authentication, moderation, or child-safety controls.
Follow the documented emulator instructions for integration tests.

## Submit a pull request

- Fork the repository where appropriate and create a focused branch.
- Describe the actual issue and why the change is useful.
- Add or update tests; state exactly what was run and any blockers.
- Include accessible UI states and Hindi/English parity where relevant.
- Keep unrelated files unchanged. Do not include secrets, real personal data, or
  files that you do not have permission to redistribute.
- By submitting contributions, confirm that you have the rights to contribute
  them under the project's MIT license; retain existing third-party notices.
- A maintainer should review substance, tests, safety, and licensing before merge.
  Prefer focused, substantive contributions; avoid duplicate or spam submissions.

See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for community expectations.
