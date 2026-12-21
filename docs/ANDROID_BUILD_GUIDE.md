# Android debug build and acceptance

## Verified local Android artifact

- Path on this machine `C:\Users\MAYUR\Desktop\gyanichacha\apps\mobile\build\app\outputs\flutter-apk\app-debug.apk`
- 167,855,076 bytes. SHA-256 `9C366024FACD86D8724B703FA747FE8F9470F9B14589A28D1A85F77B3594976D`
- `com.gyanichacha.app` version 0.1.0, code 1. Android Debug signer, v2 verified. Minimum API 24, target and compile API 36. armeabi-v7a, arm64-v8a and x86_64.
- Debug only. ENV=demo and USB=true require ADB reverse for Next on 3001 and Firebase Auth emulator on 9099. Follow [installation instructions](MOBILE_SETUP_GUIDE.md#native-client). Use disposable adults only. The build output is ignored by Git and can be removed by a clean build.
- Doctor recognizes SDK 36.0.0. Some Android licenses remain unaccepted. No manual license acceptance was needed for this build. If future tooling requires one, the owner must review it interactively with `flutter doctor --android-licenses`. No AVD or connected device was available. No install, launch or native screenshots claimed.

## Toolchain

Owner commit e2d138d contains the Flutter app. This follow-up restores the Android plugin's default debug signing only. Release signing remains explicitly unset. Keep the local debug identity outside Git. Never use it to distribute a release.

Windows inventory at start included about 38 GB free disk, Flutter 3.50.1 stable, Dart 3.14.0, Java 22.0.1, Gradle wrapper 9.5.0, AGP 9.3.1, JVM target 17, SDK command-line tools 19.0 and ADB 35.0.2. Build-Tools 36.0.0 was already installed. The authorized SDK Manager installation added Platform 36 revision 2 to the existing SDK. NDK 28.2.13676358 is the Flutter selection. Keep 26.3 and 27.0 intact. No Flutter, Java or IDE upgrade required. Monitor the FlutterFire Kotlin Gradle plugin migration warning before upgrading Flutter.

## Reproduction

Use the [PowerShell environment and prerequisites](MOBILE_SETUP_GUIDE.md). Check the verified artifact first. Build only if missing or invalidated. If setting up another machine, install only missing authorized components and let the owner review any outstanding license interactively. Keep Gradle worker limits in place.

```powershell
# From repository root
$manager = "$env:ANDROID_HOME\cmdline-tools\latest\bin\sdkmanager.bat"
if (!(Test-Path "$env:ANDROID_HOME\platforms\android-36\android.jar")) {
  & $manager "platforms;android-36"
}
Set-Location apps/mobile
flutter.bat build apk --debug --no-pub --dart-define=ENV=demo --dart-define=USB=true
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
$apk = Get-Item build/app/outputs/flutter-apk/app-debug.apk
$tools = "$env:ANDROID_HOME\build-tools\36.0.0"
& "$tools\apksigner.bat" verify --verbose --print-certs $apk.FullName
& "$tools\zipalign.exe" -c 4 $apk.FullName
& "$tools\aapt.exe" dump badging $apk.FullName | Select-String 'package:|sdkVersion|launchable-activity|debuggable|native-code'
Get-FileHash $apk.FullName -Algorithm SHA256
Set-Location ../..
```

Require successful command exits, Android Debug signer, expected package and launcher, and matching ABI and minimum SDK before installing. A rebuild can produce different bytes. Verify the actual artifact again. Debug-only cleartext is limited to 127.0.0.1 and 10.0.2.2. The USB build uses 127.0.0.1. See [device connection](MOBILE_SETUP_GUIDE.md#native-client) for installation and cleanup.

## Android acceptance checks

Run with a trusted test target, isolated services and synthetic adults only. Record OS, ABI and results by row. Avoid student data in evidence. FLAG_SECURE may prevent captures. Keep it enabled.

1. Start the app, log in as the seeded learner and reopen after force-stop. Verify session restoration and logout isolation. Use a separate disposable verified test identity needing onboarding to exercise board, grade, stream and language controls.
2. Check all navigation tabs, English and Hindi, enlarged text and TalkBack. Open a published lesson, toggle a bookmark, compare web progress and confirm repeated completion leaves XP, coins and ledger counts unchanged.
3. Check that premium and withdrawn fixtures never show protected material. Verify the public video confirmation with a separately approved public fixture. Cancel the handoff when external playback is unauthorized.
4. Start eligible practice, save, background and return, restore, submit and compare the released result with the web view. Verify no pending grades or answer keys leak.
5. Open a weekly and monthly report, request a PDF, cancel the picker, then save locally. Inspect Hindi glyphs and page edges. Exercise inbox read state, reminder settings, privacy and review requests. Keep exports private.
6. Remove only your backend reverse mapping to simulate network loss. Verify the retry state and absence of offline submission. Restore the mapping and retry. Sign out, remove test mappings and end the fixture holder.

Native sign-off requires actual execution. Publishing requires an independently approved identifier, production configuration and owner-managed signing. Never publish a demo build.
