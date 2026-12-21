# GyaniChacha — Phase 12: Complete Flutter Android and iOS Student Application

## Objective

Build a complete student-first native Flutter mobile application for GyaniChacha using the existing web platform's backend, Firebase project, authentication, educational content and business logic.

Implement Phase 12 as one consolidated development phase.

Do not create Phase 12.1, 12.2 or separate owner-driven implementation tasks.

## Current baseline

- Phase 11 locally complete.
- Unit tests: 246/246.
- Firebase regression tests: 20/20.
- Publishing and moderation workflow: 278 requests passed.
- Hosted production build: 231/231.
- Production readiness and release gates implemented.
- Six reusable development skills available.
- Recovery checkpoint: DEV-20261221T092535908Z.
- Phases 9.2 and 9.3 remain deferred.
- Hosted acceptance remains pending.
- Real-minor access and external provider activation remain restricted.

Inspect the actual working tree and preserve all existing work.

## 1. Development workflow and recovery

Follow AGENTS.md and selectively use the existing repository skills.

Use existing verification scripts, compact summaries and trusted hooks.

Save the complete Phase 12 specification into ACTIVE_TASK.md.

Maintain synchronized CHECKPOINT.md, RESUME.md and TEST_PROGRESS.md using shared checkpoint identifiers.

Use persistent Goals where supported.

Update recovery documents after every logical module and before expensive builds or tests.

When usage allowance approaches its limit, save all implementation state, pending tasks and verified evidence immediately.

If quota information is unavailable, continue frequent incremental checkpointing.

Resume from the latest verified checkpoint after allowance restoration where supported.

Otherwise, preserve exact manual continuation instructions.

Do not repeat completed implementation or circumvent usage limits.

## 2. Flutter environment inspection

Inspect the existing Windows development environment:

- Flutter SDK.
- Dart SDK.
- Android Studio.
- Android SDK.
- Java and Gradle compatibility.
- Android emulator availability.
- Physical Android device availability.
- Available disk space and memory.

Run flutter doctor and inspect actual compatibility.

Use supported stable versions.

Do not blindly upgrade system-wide SDKs, Java, Gradle or existing project dependencies.

Document missing prerequisites.

Do not install unnecessary large system components without owner approval.

## 3. Repository architecture

Keep the existing web application intact.

Create a clearly separated mobile application directory, preferably apps/mobile, unless existing repository conventions justify another location.

Use a maintainable feature-oriented Flutter architecture.

Evaluate suitable dependencies:

- Riverpod.
- GoRouter.
- Dio.
- Firebase Core.
- Firebase Authentication.
- SharedPreferences.
- Flutter localization.
- Supported video and PDF components.

Use dependency injection and testable services.

Avoid unnecessary packages.

Use a configurable proposed application identifier such as com.gyanichacha.app.

Document that the final application identifier requires owner confirmation before store publication.

Do not create another independent backend.

## 4. Existing backend integration

Inspect the trusted Next.js API transport and existing callable services.

Create typed Dart API clients and response models.

Reuse existing server-authoritative services for:

- Academic context.
- Student profiles.
- Learning progress.
- Assessments.
- Rewards.
- Membership entitlements.
- Reporting.
- Notifications.
- Privacy controls.

Use Firebase ID tokens for authenticated backend requests.

Preserve server-side token verification, role enforcement, account restrictions, academic scope and revocation checks.

Handle token expiry and refresh safely.

Implement bounded retries, cancellation and consistent error handling.

Do not duplicate assessment grading, reward accounting or entitlement decisions on the client.

Preserve the production deny-all direct-client Firestore policy.

Do not grant mobile clients unrestricted direct database access.

Where existing APIs require mobile-compatible improvements, make minimal backward-compatible changes and verify web regressions.

Document supported mobile API contracts and compatibility requirements.

## 5. Environment configuration

Support clearly separated development and staging configurations.

Local development must use isolated Firebase emulators and the local trusted backend.

Handle Android emulator access to host services correctly.

Support physical-device development configuration without weakening security.

Prevent accidental connections to live Firebase from isolated tests.

Prepare configuration examples for the existing hosted backend and Firebase project.

Do not run FlutterFire configuration against the real Firebase project if doing so would create or modify cloud resources without owner approval.

Do not embed Firebase Admin service-account credentials, provider secrets or private backend credentials in the mobile application.

Use HTTPS for hosted connections.

Restrict any necessary cleartext local testing exceptions to development builds.

## 6. Mobile design system

Reuse approved GyaniChacha branding:

- Forest green #193629.
- Deep forest #112219.
- Warm ivory #F5F0E6.
- Copper #A66B40.
- Sage #E4E8D9.
- Charcoal ink #191C18.
- Existing brand assets.
- Lora, Inter and Noto Sans Devanagari where appropriate.

Implement native Flutter components and mobile navigation.

Do not simply wrap the complete website inside a WebView.

Preserve all four age-adaptive learning experiences:

- Little Explorers.
- Young Explorers.
- Knowledge Champions.
- Future Achievers.

Support English and Hindi interfaces.

Include accessibility semantics, text scaling, keyboard support where appropriate, sufficient contrast and responsive layouts.

Use appropriate mobile loading, empty and error states.

## 7. Authentication and academic onboarding

Implement:

- Splash and initialization.
- Login.
- Registration.
- Email verification.
- Password reset.
- Logout.
- Session restoration.
- Google authentication integration foundation.
- Account status and staging-access handling.
- Academic onboarding.
- Board, class and stream selection.
- Learning-language preferences.

Preserve verified identity and account provisioning requirements.

Reuse existing guardian consent and age restrictions.

Keep real-minor participation disabled.

Google sign-in and other provider capabilities requiring native Firebase configuration must remain explicitly pending until approved and configured.

## 8. Student learning experience

Implement:

- Student dashboard.
- Continue learning.
- Subjects.
- Chapters.
- Topics.
- Written lessons.
- Supported video playback.
- Notes and resources.
- Bookmarks.
- Recent learning activity.
- Lesson completion.
- Academic progress.
- Content issue reporting.

Preserve current published revision integrity.

Exclude unpublished, archived, administratively moderated and unauthorized premium resources.

Use supported embedded video playback where appropriate.

Do not bypass content access controls or download protected media.

Respect the existing active learning-time measurement architecture.

## 9. Assessments

Implement the existing assessment experience for mobile.

Support all seven question types where applicable.

Include:

- Assessment discovery.
- Instructions.
- Attempt creation.
- Question navigation.
- Answer saving.
- Attempt restoration.
- Server-authoritative timing.
- Submission.
- Objective results.
- Pending manual grading.
- Finalized results.
- Authorized answer review.

The mobile app must not receive protected answer keys.

Do not calculate authoritative grades on the client.

Preserve revision pinning and existing reward eligibility.

Handle interruptions, application backgrounding, network failures and repeated submission safely.

## 10. Gamification and membership

Implement:

- XP and level display.
- GyaniCoin balance and transaction history.
- Streaks.
- Achievements.
- Eligible leaderboard.
- Reward catalogue.
- Authorized reward redemption.
- Membership plans and entitlement status.
- Billing history where available.

Preserve server-authoritative transactions.

Prevent duplicate reward claims.

Respect leaderboard privacy and age-related restrictions.

Keep real payment processing disabled.

Do not implement external checkout, in-app purchases or payment workarounds.

Document future mobile store billing requirements for digital educational memberships.

## 11. Analytics, reports and learning goals

Reuse Phase 10 services.

Implement:

- Learning activity.
- Subject performance.
- Assessment trends.
- Learning-time summaries.
- Evidence-based recommendations.
- Weekly progress reports.
- Monthly progress reports.
- Authorized report viewing.
- Report download and sharing controls.
- Learning goals.
- Reminder preferences.

Preserve verified guardian relationships and current consent requirements.

Use accessible HTML or native report views where practical.

Support existing English and Hindi PDF exports.

Do not expose private AI conversations or protected answers.

Do not create a separate mandatory parent application.

## 12. Notifications

Implement the existing in-app notification centre.

Include:

- Unread counts.
- Read and unread states.
- Categories.
- Pagination.
- Deep links.
- Notification preferences.
- Reminder settings.
- Quiet hours.

Prepare Firebase Cloud Messaging integration only where appropriate.

Document native Firebase configuration, device-token lifecycle, consent and APNs requirements.

Do not send actual external push notifications without owner approval.

Keep external email and unattended production scheduling disabled.

## 13. AI Tutor compatibility

Preserve the existing Phase 9.1 AI Tutor capability boundaries.

Expose a disabled or unavailable state on the mobile app where real AI is not configured.

Do not activate the mock provider in hosted builds.

Do not implement Phase 9.2 or Phase 9.3.

Do not make external AI calls.

## 14. Offline and interrupted-network behavior

Implement safe handling of:

- Temporary network loss.
- Slow connections.
- Request timeouts.
- Loading retries.
- Application backgrounding.
- App restart.
- Expired sessions.

Cache non-sensitive authorized learning metadata only where justified.

Respect current authorization before displaying protected content.

Do not expose cached premium material after entitlement revocation.

Do not cache protected assessment answers.

Do not enable offline graded assessment submission unless supported by a separately verified server-authoritative design.

Use idempotent server requests for retry-sensitive operations.

## 15. Privacy and mobile security

Preserve Phase 11 release gates and privacy controls.

Implement appropriate access to:

- Privacy policy.
- Terms of service.
- Notification preferences.
- Account data export.
- Account deletion request.
- Consent and authorization controls where applicable.
- Support and grievance information.

Verify cross-account isolation and secure session transitions.

Avoid unnecessary Android or iOS permissions.

Never expose secrets, tokens or sensitive student information through logs.

Keep production capabilities fail-closed.

Do not enable tracking, advertising or external analytics without approval.

## 16. Android and iOS build readiness

Prepare native Android and iOS project structures.

Configure appropriate application branding, icons and splash assets.

Prepare Android debug builds and release-build configuration.

Generate a locally installable APK where the available toolchain supports it.

Do not create or expose private signing keys.

Do not publish to Google Play.

Prepare iOS project configuration and document macOS, Xcode, signing and Apple account requirements.

On Windows, mark native iOS compilation and device verification as NOT TESTED if unavailable.

Do not claim a successful iOS build without actual evidence.

Prepare future store submission requirements, including privacy disclosures, account deletion, child-directed app policies and digital membership billing.

## 17. Verification

Run appropriate:

- Dart formatting.
- Flutter analysis.
- Unit tests.
- Widget tests.
- API contract tests.
- Integration tests.
- Android build.
- Android emulator or physical-device verification.
- English and Hindi localization checks.
- Accessibility and responsive UI checks.
- Relevant existing web regression tests.

Verify representative workflows:

- Login and onboarding.
- Learning and bookmarks.
- Assessment attempts.
- Session restoration.
- Rewards.
- Membership entitlements.
- Reports and analytics.
- Notifications.
- Content moderation enforcement.
- Privacy and deletion requests.
- Offline and retry behavior.
- Unauthorized access rejection.
- Disabled provider behavior.

Use isolated synthetic fixtures.

Test cross-platform synchronization between the web application and Flutter app using the same isolated backend.

For example, complete a lesson on the web and verify its progress appears on mobile without duplicating reward transactions.

Record actual PASS, FAIL, BLOCKED and NOT TESTED results.

Preserve valid previous verification evidence.

Do not unnecessarily rerun unaffected application suites.

## 18. Documentation and handover

Create or update:

- docs/PHASE_12_REPORT.md
- docs/PHASE_12_TEST_MATRIX.md
- docs/MOBILE_ARCHITECTURE.md
- docs/MOBILE_SETUP_GUIDE.md
- docs/MOBILE_API_CONTRACTS.md
- docs/MOBILE_SECURITY_MODEL.md
- docs/ANDROID_BUILD_GUIDE.md
- docs/IOS_BUILD_GUIDE.md
- docs/MOBILE_RELEASE_CHECKLIST.md

Capture representative mobile application screenshots.

Document the exact commands required to run the application locally.

Document the APK location if successfully generated.

Update roadmap, handover, progress, known issues and recovery records.

Report actual token usage, implementation time and tooling benefits where measurable.

## Global restrictions

- No separate independent database or backend.
- No weakening of existing Firestore security.
- No live Firebase mutations.
- No external provider activation.
- No Phase 9.2 or 9.3 implementation.
- No actual payment integration.
- No real-minor participation.
- No Blaze activation.
- No paid services.
- No unrestricted production access.
- No automatic Git commits, pushes or deployments.
- No Google Play or App Store publication.
- No fabricated build or test results.
- No unnecessary web application redesign.

## Completion criteria

Complete all locally achievable Phase 12 functionality in one consolidated implementation task.

Deliver a functional Android application where the local toolchain permits, plus the shared Flutter source and prepared iOS project.

Preserve existing web functionality and shared account synchronization.

Document all remaining production, native configuration and store publication dependencies.

Synchronize recovery documents and mark the persistent goal complete only when supported by actual verification evidence.

<!-- recovery -->

## Working checklist

Phase 12 · DEV-20261221T142604144Z · HEAD c709d79f5f09ca3455754bc709c83ffd8df1a880 · main · 204 working paths · staged 0

- Complete · 1 Development workflow and recovery
- Complete · 2 Flutter environment inspection
- Complete · 3 Repository architecture
- Complete · 4 Existing backend integration
- Complete · 5 Environment configuration
- Complete · 6 Mobile design system
- Complete · 7 Authentication and academic onboarding
- Complete · 8 Student learning experience
- Complete · 9 Assessments
- Complete · 10 Gamification and membership
- Complete · 11 Analytics, reports and learning goals
- Complete · 12 Notifications
- Complete · 13 AI Tutor compatibility
- Complete · 14 Offline and interrupted-network behavior
- Complete · 15 Privacy and mobile security
- Complete · Local scope only, native gates outstanding · 16 Android and iOS build readiness
- Complete · Local scope only, native gates outstanding · 17 Verification
- Complete · 18 Documentation and handover

Next · Stop at Phase 12 local handover. After SDK approval and provisioning run flutter.bat doctor -v per docs/MOBILE_SETUP_GUIDE.md, then follow docs/ANDROID_BUILD_GUIDE.md. Do not rerun unaffected suites.

Evidence · PASS Flutter analysis and 21/21 tests 12f, Dart transport, Chrome to Dart integration .tmp83-mobile-1797862522016.log, 10 widget captures, targeted ESLint, quick checks and diff hygiene. FAIL Android missing android-36. NOT TESTED native devices and iOS.

Outstanding · Android build failed missing platform 36. No APK, signing identity, AVD or attached target. iOS NOT TESTED on Windows. No hosted acceptance. See docs/PHASE_12_TEST_MATRIX.md.

Services · No task services. Doctor ADB shut down, no active Java or Dart tests. Nine loopback ports clear.

Decisions · Separate apps/mobile. Existing Next transport. Preserve 94 existing paths at c709d79.

Restrictions · No live changes, providers, minors, AI phases, billing, signing keys, publication, commits or deployment.
