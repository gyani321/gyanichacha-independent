# Mobile transport contract

POST /api/backend/{allowlistedName} with a Firebase Bearer ID token, Content-Type application/json and a single data object. Response is a result object or server error. Never submit a role, UID, score, plan activation or balance. Adult student scope only. Backend checks token revocation and staging membership. Mobile reports status classes without interpolating response bodies. No raw tokens in diagnostics.

| Operations | Contract used |
|---|---|
| getMyAccount, requestAccountProvisioning | Require active student and adult-learner kind. Only offer provisioning on not-provisioned, with explicit adult confirmation |
| getOnboardingState, getOnboardingCatalogue, completeOnboarding | Adult kind, complete status, school profile with boardId, grade, streamId, interfaceLanguage, contentLanguages and learningPreferences |
| getMyLearningSubjects, getSubjectChapters, getChapterTopics, getTopicResources | Progressive subjects → chapters → topics → resources by authorized identifiers |
| getLearningResource, getContinueLearning, getLearningActivity | Current published detail with revisionId, blocks, video, progress, bookmarked. No protected payload from a locked list row |
| updateLearningProgress, recordStudySession | opened or completed by contentId. Foreground pulses with UUID session, contentId and sequence. Server measures accepted time. No offline catch-up |
| createBookmark, removeBookmark, listMyBookmarks, reportContent | Current content ID, issue includes resource kind, revision, validated category and optional description |
| listAvailableAssessments, listMyAttempts, startAssessment, getAssessmentAttempt | Server attempt ID, pinned revision, sanitized questions, saved answers, review markers and expiration |
| saveAssessmentAnswers, submitAssessment, getAssessmentResult | Map by content ID, boolean, string, number or list depending on type. Save includes markedForReview. Only display server-released grades and explanations |
| getGamificationSummary, listLeaderboard, redeemReward | Server scope, recent transactions, eligible entries, rewardId and offer version for restricted resources |
| getMembership, studentBilling | Plans, grants, locks and billing history only. No checkout operation |
| studentInsights | view with locale and filter, preferences, history by page, generate weekly or monthly with requestId, read or revoke by report ID |
| learningInbox | list by category/page, read, unread, all, dismiss, open by opaque key. Map returned local targets to native routes and call backend again |
| accountPrivacy | export, status, request with kind and confirm true. Requests initiate manual review |

No new server operation. Keep the Phase 11 envelope, limits and role guards backward compatible. A 401 permits one forced token refresh, while other failures need explicit action. Connection timeout seven seconds and per-attempt limit twenty seconds. Abort in-flight clients on session retirement. No automatic retry of uncertain writes. Verify persisted attempt, grant or ticket state before repeating. Review the Dart fixture and sync test whenever response keys, enum strings or authorization change.
