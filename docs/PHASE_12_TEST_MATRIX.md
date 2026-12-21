# Phase 12 verification

Use [setup](MOBILE_SETUP_GUIDE.md) for commands. Log names are local evidence only. Avoid publishing emulator logs.

| Status | Scope | Evidence and limits |
|---|---|---|
| PASS | Targeted ESLint | phase83-verify, phase83-local, phase11-check and phase12-check |
| PASS | Release quick checks | Translation parity, repository secret-risk inspection and Markdown links. Corrected the prior evidence link after moving the Phase 11 archive. No staged changes. All 94 starting status entries preserved. |
| PASS | Formatting | Dart formatter over lib, test and tool |
| PASS | Flutter analysis | .agent-local/analyze12f.log. Fixed a brace lint after the previous run. |
| PASS | Flutter 21/21 | .agent-local/test12f.log. One earlier retry test exposed a Future returned from setState. Corrected and retested. |
| PASS | Authentication widgets | Fake identity login, reset, adult registration, verification, profile resume and academic selection. Unapproved host and release demo rejected. |
| PASS | Learning and layout | Four grade-band fixtures, reading, bookmarks, denial and retry, enlarged text on account and insights views |
| PASS | Attempts | Widget fixtures exercise seven answer shapes including navigation, saved values and expired timer. No local grade. |
| PASS | PDF | English and Hindi widgets re-read authorization and emitted PDF bytes to a mocked file channel. No native save assertion. |
| PASS | Transport | From apps/mobile with port 3001 free run `dart.bat tool/transport.dart`. Stub verifies single refresh, permanent expiry, 403, redirect rejection, malformed response, cancellation, offline and no replay on 503. |
| PASS | Chrome to Dart | .tmp83-mobile-1797862522016.log. Auth and Firestore emulators, Next, Chrome and Dart CLI. Catalogue grades 1–12, inactive rows, streams, publication, progress, reward deduplication, bookmarks, discovery, key exclusion for a practice item, answer persistence, grading, premium and administratively withdrawn lesson denial, goals, quiet hours, weekly and monthly report retry and cross-account denial, insights, inbox, membership, billing history, deletion request, other account and wrong-grade denial. |
| FAIL | Historical Android debug arm64, resolved below | .agent-local/build12guard.log. Initial Kotlin download TLS error. Automatic retry reached missing android-36. No APK. |
| PASS | SDK provisioning | Platform 36 revision 2 installed via SDK Manager. Build-Tools 36.0.0 reused. Doctor still flags outstanding licenses that did not block this build. All three NDK versions preserved. |
| PASS | Android debug build | .agent-local/native-build1.log. Flutter assembleDebug 1538.7s. Standard debug signing restored. Release signing remains disabled. |
| PASS | Binary verification | .agent-local/native-verify.log and native-badging.log. apksigner v2 Android Debug, zipalign -c 4, aapt package and launcher. [File and hash](ANDROID_BUILD_GUIDE.md). Merged manifest denies backup and unrestricted cleartext. |
| BLOCKED | Android runtime | ADB reported zero devices and emulator -list-avds returned no profiles. No native screenshots. |
| NOT TESTED | Device workflows | Startup, authentication, onboarding, navigation, lessons, bookmarks, playback, assessments, rewards, reports, file picker, notifications, English and Hindi, network recovery, privacy, premium and moderation. Prior widget and CLI results remain separate. |
| NOT TESTED | iOS | Windows has no Xcode, simulator or Apple signing environment |
| NOT TESTED | Native acceptance | FlutterFire session persistence, device background/resume, player launch, TalkBack, VoiceOver, installation, real file pickers, external sharing and hosted acceptance |
| NOT TESTED | Additional mobile combinations | Manual grading release, paywall change and moderation during reading, leaderboard consent, actual redemption, guardian revocation and large multi-page reports on devices |
| NOT TESTED | Full web suites this task | Preserved Phase 11 evidence of 246 unit, 20 Firebase, 278 publishing requests and 231 generated pages. Web business sources unchanged. |

## Widget captures

Synthetic Flutter renders only. [Sign-in](screenshots/phase-12/login.png), [Little Explorers](screenshots/phase-12/home-2.png), [Young Explorers](screenshots/phase-12/home-6.png), [Knowledge Champions](screenshots/phase-12/home-8.png), [Future Achievers](screenshots/phase-12/home-11.png), [lesson](screenshots/phase-12/lesson.png), [attempt](screenshots/phase-12/assessment.png), [activity](screenshots/phase-12/activity.png), [English report](screenshots/phase-12/report-en.png), [Hindi report](screenshots/phase-12/report-hi.png).
