# Phase 12 · Flutter student application

The shared student client is implemented and exercised locally with synthetic adults. Android packaging is blocked. Native acceptance and launch remain open. No APK, IPA, signing key, new backend or provider enrollment.

## What is ready to review

Start with [setup](MOBILE_SETUP_GUIDE.md), [architecture](MOBILE_ARCHITECTURE.md), [API contracts](MOBILE_API_CONTRACTS.md) and [security](MOBILE_SECURITY_MODEL.md). The package under apps/mobile contains a bilingual Flutter interface, local fonts and branding, Android and iOS shells, Firebase authentication and academic onboarding, learning, attempts, rewards, membership history, analytics, reports, goals, inbox and privacy requests. The server remains responsible for access, active time, scoring and reward transactions.

The strongest synchronization evidence is a disposable browser session and the same API client used by the app. After Chrome completed a lesson, Dart read completion and repeated the write without additional XP, coins or transactions. An assessment was saved, restored, submitted and graded by the existing service. See the [test matrix](PHASE_12_TEST_MATRIX.md) for scope.

Public video uses a confirmed handoff to the system YouTube player. Embedded playback and protected media downloads are unavailable. PDF pages use the rendered report to retain Hindi glyph shaping. Use the native text view for accessibility. Exported copies leave application control. External sharing stays closed. Existing share revocation remains available. Backgrounding retires protected screens. Save answers online before leaving. No offline grading or queue.

## Owner actions in order

1. Review [Android prerequisites](ANDROID_BUILD_GUIDE.md). Gradle installed NDK 28.2.13676358 alongside earlier versions during its retry. Platform 36 is missing. Approve the required SDK components and provide a controlled test device and existing authorized test signing identity. Recheck merged permissions and native file handling before distribution.
2. Confirm the proposed identifier com.gyanichacha.app, provision the [Apple build environment](IOS_BUILD_GUIDE.md) and run both native acceptance lists. Use only the isolated backend for initial verification.
3. Complete the independent web hosting acceptance and [mobile release checklist](MOBILE_RELEASE_CHECKLIST.md) before considering staging registration. Keep release networking closed until reviewed. No real minors, Google provider, FCM, live AI, payments, unattended delivery or store submission approved. AI phases 9.2 and 9.3 remain deferred.

The existing web application and rules were preserved. Changes to the verification harness reuse the same isolated setup, sequential workers and targeted checks. The goal meter sampled during handover reported 268,922 tokens and 7,620 seconds of goal time. This is an interim session measurement. No controlled comparison or savings estimate.
