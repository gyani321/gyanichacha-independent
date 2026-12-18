# Phase 7.1 owner testing guide

## Scope

Use synthetic adult accounts in a disposable local demo project. The test supplies published CMS revisions with distinct author and publisher records. It exercises assessment authoring, publication and grading. CMS revision review is a separate workflow. Keep its self-review prohibition in place.

## Run locally on Windows

Use the repository root with the installed root and Functions dependencies, Node 24, Java, and system Chrome. The example assumes the normal local demo configuration. Check that ports 3001, 8080 and 9099 are free and no persistent emulator session is running. Keep any existing data directory untouched. Do not run a second emulator suite.

~~~powershell
Get-Process node,java -ErrorAction SilentlyContinue | Select-Object Id,WorkingSet
$env:GCLOUD_PROJECT = "demo-gyanichacha"
$env:FIREBASE_ADMIN_PROJECT_ID = "demo-gyanichacha"
$env:NEXT_PUBLIC_FIREBASE_PROJECT_ID = "demo-gyanichacha"
$env:NEXT_PUBLIC_USE_FIREBASE_EMULATORS = "true"
$env:NEXT_PUBLIC_APP_ENV = "development"
$env:FIREBASE_CONFIG = '{"projectId":"demo-gyanichacha"}'
$env:JAVA_TOOL_OPTIONS = "-Xmx384m -XX:ActiveProcessorCount=2"
npm.cmd run build:hosted
~~~

After a successful build, run the following command in the same PowerShell session.

~~~powershell
node_modules\.bin\firebase.cmd emulators:exec --config firebase.phase71.json --project demo-gyanichacha --only auth,firestore "node scripts/phase71-local.mjs"
~~~

The test configuration loads firestore.hosted.rules and omits import and export. The runner checks the local targets, starts the production Next.js server on loopback, runs one Vitest worker, then Chrome and the probe. It does not start the Functions emulator. Check the exit status, emulator shutdown lines and original process list. Use a separate shell for any future hosted work so demo variables stay local.

## What to check

1. The editor sees published questions for the selected curriculum and subject. Use two and three marks, with a ten-minute duration. Creating the draft succeeds. The editor receives 403 when trying to publish. Restricted attempt and configuration requests also return 403 for the editor.
2. A separate super-admin publishes the draft. A synthetic student sees the two questions without keys, submits a correct numerical answer and a short answer, and sees 2/2 objective marks pending review.
3. The super-admin opens the matching attempt and grades the short answer 2/3. The student reopens it and sees 4/5, 80%, passed. The runner archives the fixture.
4. A student cannot list admin assessments or inspect another learner's attempt. Direct key reads and wallet writes fail with 403. Only server-authorized reward actions can debit the wallet.
5. Leaderboard fixtures use explicit test-only opt-in. Expect rank labels and no names or IDs. New profiles default to excluded. Foreign filters, including null for an assigned stream, must fail. Classes 1 through 3 receive no entries.
6. Check [the matrix](PHASE_07_TEST_MATRIX.md) for expected coverage. Never grant a real learner opt-in for these checks.

## Quality gates

~~~powershell
npm.cmd run test -- --maxWorkers=1 tests/config/phase7-security.test.ts tests/config/grading.test.ts tests/config/spark-backend.test.ts tests/config/cloud-spark.test.ts
npm.cmd run typecheck
npm.cmd run lint
~~~

## Hosting boundary

The browser uses production CSP. Test-only routing sends Auth requests through a same-origin path to loopback Auth and sends callable requests to the actual local Next.js backend. No permissive CSP or mocked backend responses are used. The cloud staging branch has a separate test with simulated mode and local membership records. Render, real identity-provider traffic, production credentials and live indexes require separate owner verification. No deployment is part of this procedure.
