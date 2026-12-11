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

setGlobalOptions({
  region: "us-central1",
  maxInstances: 10,
});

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
  archiveBoard,
  archiveCurriculum,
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
