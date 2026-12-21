import { setGlobalOptions } from "firebase-functions/v2";

/**
 * GyaniChacha Cloud Functions entry point.
 *
 * Phase 2 implements only foundational, testable functions:
 *   - healthCheck
 *   - getAuthenticatedContext
 *
 * Future business functions (submitQuiz, awardXP, redeemReward,
 * verifyPayment, generateAIResponse, ...) are intentionally not implemented.
 */

// Phase 5J: deployment-prepared region/resources (NOT deployed). Region
// matches Firestore (asia-south1, Mumbai) and the client/emulator constant
// `FUNCTIONS_REGION` in src/lib/firebase/emulators.ts. Conservative
// staging resources: scale-to-zero, bounded instances/memory/timeout.
setGlobalOptions({
  region: "asia-south1",
  minInstances: 0,
  maxInstances: 10,
  memory: "256MiB",
  timeoutSeconds: 60,
});

export { studentInsights } from "./modules/reporting/reports";
export { learningInbox } from "./modules/reporting/inbox";
export {accountPrivacy} from "./modules/accounts/privacy";
export { reportingAdmin } from "./modules/reporting/admin";
export { studentTutor,tutorAdmin } from "./modules/tutor/api";
export { studentBilling, billingAdmin } from "./modules/billing/api";
export { getAuthenticatedContext } from "./modules/auth/context";
export { healthCheck } from "./modules/system/health";
export {
  createGuardianLearnerProfile,
  declineLearnerConsent,
  getGuardianDashboard,
  getMyAccount,
  grantLearnerConsent,
  requestAccountProvisioning,
  syntheticVerifyGuardian,
  withdrawLearnerConsent,
} from "./modules/accounts/provisioning";
export {
  completeOnboarding,
  getOnboardingCatalogue,
  getOnboardingState,
  saveOnboardingProgress,
  updateAcademicPreferences,
} from "./modules/accounts/onboarding";
export { getPersonalizedDashboard } from "./modules/accounts/dashboard";
export {
  getAdminContext,
  getAdminOverview,
  listAdminAuditLogs,
  listAdminUsers,
} from "./modules/admin/admin";
export {
  grantCloudTester,
  listCloudTesters,
  revokeCloudTester,
} from "./modules/admin/testers";
export {
  addSubjectToCurriculum,
  archiveBoard,
  archiveCurriculum,
  associateStreamToClass,
  archiveGradeConfig,
  archiveStream,
  archiveSubject,
  createBoard,
  createCurriculum,
  createGradeConfig,
  createStream,
  createSubject,
  getCurriculumRecord,
  listBoards,
  listCurricula,
  listGradeConfigs,
  listStreams,
  listSubjects,
  restoreBoard,
  restoreCurriculum,
  restoreGradeConfig,
  restoreStream,
  restoreSubject,
  updateBoard,
  updateCurriculum,
  updateGradeConfig,
  updateStream,
  updateSubject,
} from "./modules/curriculum/curriculum";
export {reportContent,contentModeration} from "./modules/cms/moderation";
export {getPublishingAccess,setPublishingAccess} from "./modules/cms/publishing";
// Phase 5 CMS (chapters/topics, contributors, assets, content lifecycle,
// review/publishing, import, notifications, overview).
export {
  archiveChapter,
  archiveTopic,
  createChapter,
  createTopic,
  listChapters,
  listTopics,
  restoreChapter,
  restoreTopic,
  updateChapter,
  updateTopic,
} from "./modules/cms/chapters";
export {
  getContributorProfile,
  getMyContributorApplication,
  listContributorApplications,
  reviewContributorApplication,
  setContributorScopes,
  setContributorStatus,
  submitContributorApplication,
} from "./modules/cms/contributors";
export { createUploadIntent, finalizeAsset, getAsset } from "./modules/cms/assets";
export {
  manageContentDraft,
  archiveContentRevision,
  createContentRevision,
  getContentRevision,
  listContentRevisions,
  submitContentForReview,
  updateContentRevision,
} from "./modules/cms/content";
export {
  approveRevision,
  listPublishedContent,
  listReviewQueue,
  publishRevision,
  rejectRevision,
  requestRevisionChanges,
  startReview,
  unpublishContent,
} from "./modules/cms/review";
export { importContentRows } from "./modules/cms/imports";
export { listMyNotifications, markNotificationRead } from "./modules/cms/notifications";
export { getCmsOverview } from "./modules/cms/overview";
// Phase 6 student learning (Checkpoint 1)
export {
  createBookmark,
  getChapterTopics,
  getContinueLearning,
  getLearningActivity,
  getLearningDashboard,
  getLearningProgress,
  getLearningResource,
  getMyLearningSubjects,
  getSubjectChapters,
  getTopicResources,
  listMyBookmarks,
  recordStudySession,
  removeBookmark,
  updateLearningProgress,
} from "./modules/learning/learning";
export {configureMembership,membershipAdmin,getMembership} from "./modules/learning/membership";
// Phase 7 assessments + gamification
export {
  manageAssessment,
  archiveAssessment,
  createAssessment,
  getAssessmentAttempt,
  getAdminAttemptDetail,
  getAssessmentResult,
  getGamificationConfig,
  getGamificationSummary,
  gradeSubjectiveAnswer,
  listAdminAssessments,
  listAdminAttempts,
  listAvailableAssessments,
  listLeaderboard,
  listMyAttempts,
  publishAssessment,
  redeemReward,
  saveAssessmentAnswers,
  startAssessment,
  submitAssessment,
} from "./modules/learning/assessments";
