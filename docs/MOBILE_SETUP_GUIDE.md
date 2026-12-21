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

Use the prebuilt debug APK with one trusted, non-production Android test target. For a physical phone, open Settings → About phone and tap Build number seven times. Enable USB debugging under Developer options, use a data cable, unlock and authorize this computer after checking its RSA fingerprint. Install the OEM Windows USB driver if required. Alternatively start a compatible x86_64 AVD in Device Manager. No network ADB or public port forwarding.

1. In a root PowerShell terminal use the environment above. Start `node scripts/phase83-verify.mjs mobile-demo` and wait for MOBILE READY as described above. Keep the terminal open. This holder seeds demo data, performs the synchronization check and expires after 20 minutes.
2. In another root PowerShell with the same PATH run the commands below. Substitute the serial shown with state `device`. Do not install over a production account or differently signed app. On a signature mismatch use a separate clean test device. If a reverse mapping already exists, investigate it before proceeding.

```powershell
adb devices -l
$serial = 'DEVICE_SERIAL'
$apk = (Resolve-Path 'apps/mobile/build/app/outputs/flutter-apk/app-debug.apk').Path
adb -s $serial reverse --list
adb -s $serial reverse --no-rebind tcp:3001 tcp:3001
adb -s $serial reverse --no-rebind tcp:9099 tcp:9099
adb -s $serial install -r $apk
adb -s $serial shell am start -W -n com.gyanichacha.app/.MainActivity
```

3. Require Success on install and a successful launch. Use the disposable account above. This build uses ENV=demo and USB=true for both phone and emulator. The two loopback mappings reach Next and Auth. Firestore stays behind Next. No direct Firestore mapping. If login fails, check the holder deadline and mappings before retrying. A restarted holder uses fresh identities.
4. Follow the [Android acceptance checks](ANDROID_BUILD_GUIDE.md). Sign out before stopping the holder. Remove only mappings you created. Disable USB debugging and revoke computer authorization on a shared phone.

```powershell
adb -s $serial reverse --remove tcp:3001
adb -s $serial reverse --remove tcp:9099
```

For a separate emulator-only source run without reverse mappings, use `flutter.bat run -d emulator-5554 --dart-define-from-file=config/demo.json` from apps/mobile. This alternative uses 10.0.2.2 and may replace the default output APK. Preserve the verified build separately if needed.

For an iOS simulator on the same Mac as the backend use `flutter run -d SIMULATOR_ID --dart-define=ENV=demo`. Debug access is loopback only. Do not relax ATS globally. Repeat the smoke test with lesson completion in each direction and inspect ledger counts. Confirm logout and restored sessions on actual hardware.

Staging is deliberately gated. config/staging.example.json documents proposed settings with a reserved hostname. The URL and project fields are informational. A reviewed HTTPS host must be pinned in MobileConfig and the approved platform Firebase configuration supplied separately. Without those approvals ENV=staging must show unavailable. Never bundle an Admin key or production native config in demo builds.
