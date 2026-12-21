# Phase 12 · Flutter student application

The shared student client has a verified local debug APK. Device acceptance and launch remain open. No production signing or distribution.

## Verified local Android artifact

- Path on this machine `C:\Users\MAYUR\Desktop\gyanichacha\apps\mobile\build\app\outputs\flutter-apk\app-debug.apk`
- 167,855,076 bytes. SHA-256 `9C366024FACD86D8724B703FA747FE8F9470F9B14589A28D1A85F77B3594976D`
- `com.gyanichacha.app` version 0.1.0, code 1. Android Debug signer, v2 verified. Minimum API 24, target and compile API 36. armeabi-v7a, arm64-v8a and x86_64.
- Debug only. ENV=demo and USB=true require ADB reverse for Next on 3001 and Firebase Auth emulator on 9099. Follow [installation instructions](MOBILE_SETUP_GUIDE.md#native-client). Use disposable adults only. The build output is ignored by Git and can be removed by a clean build.
- Doctor recognizes SDK 36.0.0. Some Android licenses remain unaccepted. No manual license acceptance was needed for this build. If future tooling requires one, the owner must review it interactively with `flutter doctor --android-licenses`. No AVD or connected device was available. No install, launch or native screenshots claimed.

## What is ready to review

Start with [setup](MOBILE_SETUP_GUIDE.md), [architecture](MOBILE_ARCHITECTURE.md), [API contracts](MOBILE_API_CONTRACTS.md) and [security](MOBILE_SECURITY_MODEL.md). The package under apps/mobile contains a bilingual Flutter interface, local fonts and branding, Android and iOS shells, Firebase authentication and academic onboarding, learning, attempts, rewards, membership history, analytics, reports, goals, inbox and privacy requests. The server remains responsible for access, active time, scoring and reward transactions.

The strongest synchronization evidence is a disposable browser session and the same API client used by the app. After Chrome completed a lesson, Dart read completion and repeated the write without additional XP, coins or transactions. An assessment was saved, restored, submitted and graded by the existing service. See the [test matrix](PHASE_12_TEST_MATRIX.md) for scope.

Public video uses a confirmed handoff to the system YouTube player. Embedded playback and protected media downloads are unavailable. PDF pages use the rendered report to retain Hindi glyph shaping. Use the native text view for accessibility. Exported copies leave application control. External sharing stays closed. Existing share revocation remains available. Backgrounding retires protected screens. Save answers online before leaving. No offline grading or queue.

## Owner actions in order

1. Connect a trusted test target and follow the [Android acceptance checks](ANDROID_BUILD_GUIDE.md). Verify file handling, lifecycle, restrictions and synchronization before distribution.
2. Confirm the proposed identifier com.gyanichacha.app, provision the [Apple build environment](IOS_BUILD_GUIDE.md) and run both native acceptance lists. Use only the isolated backend for initial verification.
3. Complete the independent web hosting acceptance and [mobile release checklist](MOBILE_RELEASE_CHECKLIST.md) before considering staging registration. Keep release networking closed until reviewed. No real minors, Google provider, FCM, live AI, payments, unattended delivery or store submission approved. AI phases 9.2 and 9.3 remain deferred.

The existing web application and rules were preserved. Changes to the verification harness reuse the same isolated setup, sequential workers and targeted checks. The earlier Flutter implementation goal meter sampled during the original handover reported 268,922 tokens and 7,620 seconds of goal time. This is an interim session measurement. No controlled comparison or savings estimate.
