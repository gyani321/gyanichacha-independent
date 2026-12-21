/**
 * Pure guards for the trusted Next.js backend route (Phase 5J.1).
 * No Admin SDK / no server-only imports — unit-testable in isolation.
 * Authorization itself lives in the shared handlers; these helpers only
 * bound and classify requests before invocation.
 */

/** Callables that must never run without Cloud Storage. */
export const STORAGE_DEPENDENT_CALLABLES = new Set(["createUploadIntent", "finalizeAsset"]);

/**
 * Hard-denied through the Next/Spark API in every mode: the synthetic
 * guardian-verification fixture (emulator-only forever) and all
 * minor/guardian provisioning+consent operations (blocked in cloud until
 * real guardian verification exists; emulator clients use the direct
 * callable transport for synthetic tests, never this route).
 */
export const SPARK_DENIED_CALLABLES = new Set([
  "syntheticVerifyGuardian",
  "createGuardianLearnerProfile",
  "grantLearnerConsent",
  "declineLearnerConsent",
  "withdrawLearnerConsent",
  "getGuardianDashboard",
]);

/**
 * Explicit server-side allowlist for the Next/Spark API (Phase 5J.1
 * hardening). Loading handlers into server memory is not exposure: only
 * names below may be invoked through the route. Keep private operations disjoint
 * from the storage-dependent and hard-denied sets above.
 */
export const SPARK_ALLOWED_CALLABLES = new Set([
  // System & auth context
  "healthCheck",
  "getAuthenticatedContext",
  // Adult accounts + onboarding + dashboard
  "getMyAccount",
  "accountPrivacy",
  "requestAccountProvisioning",
  "getOnboardingCatalogue",
  "getOnboardingState",
  "saveOnboardingProgress",
  "completeOnboarding",
  "updateAcademicPreferences",
  "getPersonalizedDashboard",
  // Admin
  "getAdminContext",
  "getAdminOverview",
  "grantCloudTester",
  "listCloudTesters",
  "revokeCloudTester",
  "listAdminUsers",
  "listAdminAuditLogs",
  // Curriculum structure
  "addSubjectToCurriculum",
  "associateStreamToClass",
  "listBoards",
  "createBoard",
  "updateBoard",
  "archiveBoard",
  "restoreBoard",
  "listGradeConfigs",
  "createGradeConfig",
  "updateGradeConfig",
  "archiveGradeConfig",
  "restoreGradeConfig",
  "listStreams",
  "createStream",
  "updateStream",
  "archiveStream",
  "restoreStream",
  "listSubjects",
  "createSubject",
  "updateSubject",
  "archiveSubject",
  "restoreSubject",
  "listCurricula",
  "createCurriculum",
  "updateCurriculum",
  "archiveCurriculum",
  "restoreCurriculum",
  "getCurriculumRecord",
  // Chapters & topics
  "listChapters",
  "createChapter",
  "updateChapter",
  "archiveChapter",
  "restoreChapter",
  "listTopics",
  "createTopic",
  "updateTopic",
  "archiveTopic",
  "restoreTopic",
  // Contributors
  "submitContributorApplication",
  "getMyContributorApplication",
  "getContributorProfile",
  "listContributorApplications",
  "reviewContributorApplication",
  "setContributorScopes",
  "setContributorStatus",
  // Assets (metadata read only; upload/finalize are storage-dependent)
  "getAsset",
  // Content revisions
  "createContentRevision",
  "updateContentRevision",
  "getContentRevision",
  "listContentRevisions",
  "submitContentForReview",
  "manageContentDraft",
  "archiveContentRevision",
  // Review & publishing
  "listReviewQueue",
  "startReview",
  "approveRevision",
  "requestRevisionChanges",
  "rejectRevision",
  "reportContent","contentModeration",
  "getPublishingAccess","setPublishingAccess",
  "publishRevision",
  "unpublishContent",
  "listPublishedContent",
  // Import & notifications & overview
  "importContentRows",
  "listMyNotifications",
  "markNotificationRead",
  "getCmsOverview",
  // Phase 6 student learning
  "createBookmark",
  "getChapterTopics",
  "getContinueLearning",
  "getLearningActivity",
  "getLearningDashboard",
  "getLearningProgress",
  "getLearningResource",
  "getMyLearningSubjects",
  "getSubjectChapters",
  "getTopicResources",
  "listMyBookmarks",
  "recordStudySession",
  "removeBookmark",
  "updateLearningProgress",
  // Phase 7 assessments + gamification (storage-independent)
  "createAssessment",
  "publishAssessment",
  "manageAssessment",
  "archiveAssessment",
  "listAdminAssessments",
  "listAvailableAssessments",
  "startAssessment",
  "getAssessmentAttempt",
  "saveAssessmentAnswers",
  "submitAssessment",
  "getAssessmentResult",
  "gradeSubjectiveAnswer",
  "getAdminAttemptDetail",
  "listMyAttempts",
  "listAdminAttempts",
  "getGamificationSummary",
  "studentInsights", "learningInbox", "reportingAdmin",
  "studentTutor", "tutorAdmin",
  "studentBilling",
  "billingAdmin",
  "configureMembership", "membershipAdmin", "getMembership",
  "redeemReward",
  "listLeaderboard",
  "getGamificationConfig",
]);

/** True when the route may invoke this callable (storage checked separately). */
export function isSparkAllowedCallable(name: string): boolean {
  if (SPARK_DENIED_CALLABLES.has(name)) return false;
  if (STORAGE_DEPENDENT_CALLABLES.has(name)) return true;
  return SPARK_ALLOWED_CALLABLES.has(name);
}

/** Callables callable without an ID token (handler still decides). */
export const PUBLIC_CALLABLES = new Set(["healthCheck"]);

export const MAX_BACKEND_BODY_BYTES = 1_000_000;
export const BACKEND_RATE_LIMIT_PER_MINUTE = 180;

const CALLABLE_NAME_PATTERN = /^[A-Za-z]{1,80}$/;

export function isValidCallableName(name: string): boolean {
  return CALLABLE_NAME_PATTERN.test(name);
}

export function parseBearerToken(header: string | null): string | null {
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  const token = match?.[1]?.trim();
  return token ? token : null;
}

export function httpStatusForCallableStatus(status: string): number {
  switch (status) {
    case "unauthenticated":
      return 401;
    case "permission-denied":
      return 403;
    case "not-found":
      return 404;
    case "already-exists":
      return 409;
    case "resource-exhausted":
      return 429;
    case "unavailable":
      return 503;
    case "failed-precondition":
    case "invalid-argument":
    case "out-of-range":
      return 400;
    default:
      return 500;
  }
}

const EMULATOR_ENV_KEYS = [
  "FIRESTORE_EMULATOR_HOST",
  "FIREBASE_AUTH_EMULATOR_HOST",
  "FIREBASE_STORAGE_EMULATOR_HOST",
  "STORAGE_EMULATOR_HOST",
  "FUNCTIONS_EMULATOR",
  "FIREBASE_EMULATOR_HUB",
] as const;

export const SPARK_CLOUD_PROJECT_ID = "gyanichacha-913e9";
export const EMULATOR_DEMO_PROJECT_ID = "demo-gyanichacha";

/**
 * Fail-closed environment check for the Spark backend: pinned project and
 * no emulator indicators. In emulator mode the demo project is required.
 */
export function assertBackendEnvironment(
  env: Readonly<Record<string, string | undefined>>,
  projectId: string,
  mode: string,
): void {
  if (mode === "emulator") {
    if (projectId !== EMULATOR_DEMO_PROJECT_ID) {
      throw new Error(`Emulator backend requires the demo project, got "${projectId}".`);
    }
    return;
  }
  const present = EMULATOR_ENV_KEYS.filter((key) => env[key] !== undefined && env[key] !== "");
  if (present.length > 0) {
    throw new Error(`Refusing Spark backend with emulator variables set: ${present.join(", ")}.`);
  }
  if (env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true") {
    throw new Error("Refusing Spark backend while emulator mode is enabled.");
  }
  if (projectId !== SPARK_CLOUD_PROJECT_ID) {
    throw new Error(`Spark backend is pinned to ${SPARK_CLOUD_PROJECT_ID}, got "${projectId}".`);
  }
}

/**
 * Authentication failure classification (Phase 6.1 hotfix). Pure and
 * unit-tested: distinguishes operational failures (environment, Admin
 * initialization, credentials/IAM — client gets a generic 500-class
 * "unavailable") from genuinely invalid user tokens (generic 401).
 * Never inspect token/secret contents — only SDK error codes and
 * sanitized message patterns.
 */
export type AuthFailureStage =
  | "environment"
  | "admin-init"
  | "credential"
  | "token-verify"
  | "unknown";

export interface AuthFailureClassification {
  readonly stage: AuthFailureStage;
  readonly errorCode: string | null;
  readonly clientStatus: "unauthenticated" | "internal";
}

const CREDENTIAL_PATTERN =
  /credential|private key|service account|failed to parse|unable to detect|enoent|application-default/i;
const IAM_PERMISSION_PATTERN =
  /permission_denied|permission denied|does not have permission|iam\.serviceaccounts|403\b/i;

export function classifyAuthFailure(error: unknown): AuthFailureClassification {
  const code =
    error && typeof error === "object" && "code" in error
      ? String((error as { code: unknown }).code)
      : null;
  const name =
    error instanceof Error ? error.name : "";
  const message = error instanceof Error ? error.message : "";

  // Configuration failures from our own Admin/environment resolution.
  if (
    name === "FirebaseConfigurationError" ||
    /configuration is incomplete|admin credentials are partially|emulator backend|refusing spark backend|pinned to|must never be used|is required outside emulator mode|only supports/i.test(
      message,
    )
  ) {
    return { stage: "admin-init", errorCode: code, clientStatus: "internal" };
  }
  // Credential loading / OAuth minting failures (operational, not user tokens).
  if (CREDENTIAL_PATTERN.test(message) || IAM_PERMISSION_PATTERN.test(message)) {
    return { stage: "credential", errorCode: code, clientStatus: "internal" };
  }
  // Firebase Auth SDK token verification failures.
  if (code && code.startsWith("auth/")) {
    return { stage: "token-verify", errorCode: code, clientStatus: "unauthenticated" };
  }
  if (/id-token|invalid token|token expired|revoked/i.test(message)) {
    return { stage: "token-verify", errorCode: code, clientStatus: "unauthenticated" };
  }
  return { stage: "unknown", errorCode: code, clientStatus: "internal" };
}

/** Credential mechanism label only — never contents. Safe for logs. */
export function credentialMechanism(env: Readonly<Record<string, string | undefined>>): string {
  if (env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true") return "emulator";
  if (env.FIREBASE_ADMIN_CLIENT_EMAIL?.trim()) return "env-service-account";
  if (env.GOOGLE_APPLICATION_CREDENTIALS?.trim()) return "application-default-file";
  return "application-default-ambient";
}

/** Tiny in-process fixed-window limiter (localhost controlled testing). */
export class FixedWindowRateLimiter {
  private window = -1;
  private readonly hits = new Map<string, { windowStart: number; count: number }>();

  constructor(
    private readonly limitPerMinute: number = BACKEND_RATE_LIMIT_PER_MINUTE,
    private readonly now: () => number = () => Date.now(),
  ) {}

  check(key: string): boolean {
    const windowStart = Math.floor(this.now() / 60_000) * 60_000;
    if (windowStart !== this.window) {
      this.window = windowStart;
      this.hits.clear();
    }
    const current = this.hits.get(key);
    if (!current || current.windowStart !== windowStart) {
      if(this.hits.size >= 4096) return false;
      this.hits.set(key, { windowStart, count: 1 });
      return true;
    }
    current.count += 1;
    return current.count <= this.limitPerMinute;
  }
}

// Count bytes before decoding, including for chunked bodies without Content-Length.
export async function readEnvelope(request: Request):Promise<Record<string,unknown>> {
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type")??""))throw Error("media");
  if(Number(request.headers.get("content-length"))>MAX_BACKEND_BODY_BYTES)throw Error("size");
  const stream=request.body?.getReader();
  if(!stream)throw Error("empty");
  const decoder=new TextDecoder("utf-8",{fatal:true});
  let size=0, text="";
  try{
    for(;;){
      const {value,done}=await stream.read();
      if(done)break;
      size+=value.byteLength;
      if(size>MAX_BACKEND_BODY_BYTES)throw Error("size");
      text+=decoder.decode(value,{stream:true});
    }
  }catch(err){void stream.cancel().catch(()=>undefined);throw err}
  finally{stream.releaseLock()}
  const envelope=JSON.parse(text+decoder.decode());
  const object=(x:unknown)=>x!==null&&typeof x==="object"&&!Array.isArray(x);
  if(!object(envelope)||Object.keys(envelope).some(k=>k!=="data")||!object(envelope.data??{}))throw Error("shape");
  return envelope.data??{};
}

export function safeOrigin(request:Request){
 const origin=request.headers.get("origin");
 if(request.headers.get("sec-fetch-site")==="cross-site")return false;
 if(!origin)return true;
 try{
   const url=new URL(origin);
   return ["https:","http:"].includes(url.protocol)&&url.origin===origin&&url.host===(request.headers.get("host")??new URL(request.url).host).toLowerCase();
 }catch{return false}
}
