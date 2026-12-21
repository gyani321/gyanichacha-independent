# Running the student application

Use disposable fixtures only. No FlutterFire cloud registration. The existing student app identifier com.gyanichacha.app needs owner confirmation. The installed Flutter SDK is outside PATH. Use process-local variables in each PowerShell terminal. If Git reports dubious SDK ownership, verify provenance and the SDK path with the owner before trusting that location. Do not change global Git configuration.

```powershell
$env:FLUTTER_ROOT='C:\src\flutter'
$env:ANDROID_HOME="$env:LOCALAPPDATA\Android\Sdk"
$env:Path="$env:FLUTTER_ROOT\bin;$env:ANDROID_HOME\platform-tools;$env:ANDROID_HOME\emulator;$env:Path"
$env:DART_EXE="$env:FLUTTER_ROOT\bin\cache\dart-sdk\bin\dart.exe"
$env:FLUTTER_SUPPRESS_ANALYTICS='true'
# Only for the verified shared SDK with an ownership mismatch
$env:GIT_CONFIG_COUNT='1'
$env:GIT_CONFIG_KEY_0='safe.directory'
$env:GIT_CONFIG_VALUE_0='C:/src/flutter'
flutter.bat doctor -v
Set-Location apps/mobile
flutter.bat pub get
dart.bat format --output=none --set-exit-if-changed lib test tool
flutter.bat analyze --no-pub
# With port 3001 free, before starting Next
dart.bat tool/transport.dart
flutter.bat test --no-pub --concurrency=1 --dart-define=CAPTURE=true
Set-Location ../..
```

CAPTURE writes only synthetic widget captures to docs/screenshots/phase-12. Omit it for ordinary test runs.

## Backend

Use the existing repo prerequisites, Node 24, compatible Java, local Chrome, npm ci and npm --prefix functions ci on fresh clones. Use the pinned Firebase CLI and isolated project harness. From project root ensure ports are free. Reuse an unchanged demo build. Only if missing or stale, run `node scripts/phase83-verify.mjs build` first.

```powershell
node scripts/agent.mjs services
node scripts/phase83-verify.mjs mobile
```

This starts disposable Auth and Firestore, a production-mode Next server on localhost:3001, synthetic verified adults and a published lesson, then Chrome and the actual Dart HTTP client. No emulator imports or exports. Inspect the printed log for PASS and failures without sharing raw logs. The Dart CLI requires DART_EXE or dart on PATH.

For an attended session run `node scripts/phase83-verify.mjs mobile-demo` instead. Ensure .agent-local/stop-mobile is absent before starting. Wait for MOBILE READY in the printed .tmp83-mobile-demo log. The holder expires after 20 minutes. To end early create the stop marker from another root terminal with `New-Item .agent-local/stop-mobile -ItemType File`. After normal exit remove only that marker, check services again. Use learner6@example.test with fixture password correct-horse-9. These are disposable emulator identities. Never enter real credentials.

## Native client

After native prerequisites and owner signing approval, open apps/mobile and use the debug configuration. Android virtual devices use 10.0.2.2 for host loopback. A trusted USB device can use adb reverse with USB=true. Never expose the emulator on a public network.

```powershell
flutter.bat devices
flutter.bat run -d emulator-5554 --dart-define-from-file=config/demo.json
# Alternative for a single trusted USB device, use its actual serial
adb reverse tcp:3001 tcp:3001
adb reverse tcp:9099 tcp:9099
flutter.bat run -d DEVICE_SERIAL --dart-define=ENV=demo --dart-define=USB=true
adb reverse --remove tcp:3001
adb reverse --remove tcp:9099
```

For an iOS simulator on the same Mac as the backend use `flutter run -d SIMULATOR_ID --dart-define=ENV=demo`. Debug access is loopback only. Do not relax ATS globally. Repeat the smoke test with lesson completion in each direction and inspect ledger counts. Confirm logout and restored sessions on actual hardware.

Staging is deliberately gated. config/staging.example.json documents proposed settings with a reserved hostname. The URL and project fields are informational. A reviewed HTTPS host must be pinned in MobileConfig and the approved platform Firebase configuration supplied separately. Without those approvals ENV=staging must show unavailable. Never bundle an Admin key or production native config in demo builds.
