---
name: firebase-engineering
description: Implement Firebase Auth, Firestore schema, trusted backend or emulator changes within Spark limits.
---

1. Trace src/lib/firebase/callable-transport.ts through src/server/backend-guard.ts to functions/src/index.ts and the relevant module. Consult docs/BACKEND_TRANSPORT_GUIDE.md, FIREBASE_SPARK_INTEGRATION.md or DATABASE_SCHEMA.md for the touched boundary.
2. Keep credentials server-only. Verify identity and staging eligibility, load active role, resolve learner and guardian consent, then check board, grade, stream, subject and current content entitlements. Extend allowlist and denial tests together.
3. Use transactions with all reads first, deterministic operation IDs and retry-safe writes for contested state. Bound reads, select necessary fields, paginate by stable cursor and compare queries with firestore.indexes.json. Avoid paid infrastructure and direct production reads.
4. Use docs/EMULATOR_GUIDE.md and the existing demo harness. Confirm demo project and loopback hosts before writes. Exercise unauthorized, replay and concurrent cases. Inspect production configuration through tracked examples, rules and index definitions only. Never print env values or run cloud setup scripts for inspection.
