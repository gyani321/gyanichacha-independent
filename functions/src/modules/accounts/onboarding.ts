import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { onCall, type CallableRequest, HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import { parseInput } from "../../utils/validation";
import { permissionDenied } from "../../utils/errors";
import {
  assertBackendAccountAccess,
  db,
  loadUserDoc,
  requireParentUser,
  requireVerifiedEmail,
  writeAudit,
  type UserDoc,
} from "./provisioning";
import { computeEffectiveAccess, effectiveConsentStatus } from "./state-machine";
import {
  ONBOARDING_SCHEMA_VERSION,
  validateAcademicDraft,
  validateCompleteProfileCatalogue,
  validateDraftAgainstCatalogue,
  type AcademicDraft,
  type OnboardingCatalogue,
} from "./academic-config";

/**
 * Academic onboarding callables (Phase 4B.4, emulator-only).
 *
 * Authorization is rechecked on every operation against server state:
 * adult learners act only on `studentProfiles/{uid}`; parents act only on
 * guardian-managed learners whose link is active AND whose consent is
 * granted and unexpired at call time. Academic fields can never modify
 * roles, XP/coins, scores, consent, entitlements or audit records.
 */

interface Target {
  profileId: string;
  kind: "adult" | "guardian";
  parentUid?: string;
  user: UserDoc;
}

async function assertActiveProvisioned(uid: string): Promise<UserDoc> {
  const user = await loadUserDoc(uid);
  if (!user) {
    throw new HttpsError(
      "failed-precondition",
      "Account provisioning is required before academic onboarding.",
    );
  }
  if (user.accountStatus !== "active") {
    throw permissionDenied("This account is not active.");
  }
  return user;
}

async function resolveTarget(request: CallableRequest, learnerId?: string): Promise<Target> {
  await assertBackendAccountAccess(request);
  const { uid } = requireVerifiedEmail(request);
  const user = await assertActiveProvisioned(uid);

  if (user.role === "parent") {
    if (!learnerId) {
      throw new HttpsError("invalid-argument", "learnerId is required for guardian accounts.");
    }
    await requireParentUser(uid);
    return { profileId: learnerId, kind: "guardian", parentUid: uid, user };
  }

  if (user.role === "student") {
    if (learnerId && learnerId !== uid) {
      throw permissionDenied("Adult learners can only access their own profile.");
    }
    return { profileId: uid, kind: "adult", user };
  }

  throw permissionDenied("This account type cannot use academic onboarding.");
}

interface AccessInfo {
  effectiveAccess: boolean;
  consentStatus: string;
  linkStatus: string;
}

async function loadGuardianAccess(
  tx: FirebaseFirestore.Transaction,
  parentUid: string,
  learnerId: string,
): Promise<AccessInfo> {
  const store = db();
  const snaps = await tx.getAll(
    store.doc(`parentLinks/${parentUid}_${learnerId}`),
    store.doc(`consents/consent_${learnerId}`),
    store.doc(`studentProfiles/${learnerId}`),
  );
  const linkSnap = snaps[0]!;
  const consentSnap = snaps[1]!;
  const profileSnap = snaps[2]!;
  if (!linkSnap.exists || !consentSnap.exists || !profileSnap.exists) {
    throw permissionDenied("No guardian-managed learner found for this parent account.");
  }
  const link = linkSnap.data() as { status?: string };
  const consent = consentSnap.data() as {
    status?: string;
    expiresAt?: FirebaseFirestore.Timestamp | null;
  };
  const profile = profileSnap.data() as { status?: string };
  const expiresAtMs =
    consent.expiresAt && typeof consent.expiresAt.toMillis === "function"
      ? consent.expiresAt.toMillis()
      : null;
  const nowMs = Date.now();
  return {
    effectiveAccess: computeEffectiveAccess({
      linkStatus: link.status ?? "",
      consentStatus: consent.status ?? "",
      consentExpiresAtMs: expiresAtMs,
      profileStatus: profile.status ?? "",
      nowMs,
    }),
    consentStatus: effectiveConsentStatus({
      consentStatus: consent.status ?? "",
      consentExpiresAtMs: expiresAtMs,
      nowMs,
    }),
    linkStatus: link.status ?? "",
  };
}

function academicYearFor(now: Date): string {
  const year = now.getFullYear();
  const startYear = now.getMonth() >= 3 ? year : year - 1;
  return `${startYear}-${startYear + 1}`;
}

function anonymousNameFor(uid: string): string {
  const suffix = createHash("sha256").update(uid).digest("hex").slice(0, 6);
  return `Explorer ${suffix}`;
}

function academicFieldsOf(data: Record<string, unknown>): Record<string, unknown> {
  return {
    learningProgram: data.learningProgram ?? null,
    boardId: data.boardId ?? null,
    grade: data.grade ?? null,
    streamId: data.streamId ?? null,
    interfaceLanguage: data.interfaceLanguage ?? null,
    contentLanguages: data.preferredContentLanguages ?? [],
    learningPreferences: data.learningPreferences ?? [],
  };
}

function draftToProfileFields(draft: AcademicDraft): Record<string, unknown> {
  const fields: Record<string, unknown> = {};
  if (draft.learningProgram !== undefined) fields.learningProgram = draft.learningProgram;
  if (draft.boardId !== undefined) fields.boardId = draft.boardId;
  if (draft.grade !== undefined) fields.grade = draft.grade;
  if (draft.streamId !== undefined) fields.streamId = draft.streamId;
  if (draft.interfaceLanguage !== undefined) fields.interfaceLanguage = draft.interfaceLanguage;
  if (draft.contentLanguages !== undefined) {
    fields.preferredContentLanguages = draft.contentLanguages;
    fields.contentLanguage = draft.contentLanguages[0] ?? null;
  }
  if (draft.learningPreferences !== undefined) {
    fields.learningPreferences = draft.learningPreferences;
  }
  return fields;
}

const learnerIdField = { learnerId: z.string().trim().min(1).max(200).optional() };

const draftSchema = z
  .object({
    learningProgram: z.string().optional(),
    boardId: z.string().optional(),
    grade: z.number().optional(),
    streamId: z.string().nullable().optional(),
    interfaceLanguage: z.string().optional(),
    contentLanguages: z.array(z.string()).optional(),
    learningPreferences: z.array(z.string()).optional(),
  })
  .strict();

const getStateSchema = z.object({ ...learnerIdField }).strict();
const saveProgressSchema = z
  .object({
    ...learnerIdField,
    step: z.number().int().min(1).max(8),
    draft: draftSchema,
  })
  .strict();
const completeSchema = z.object({ ...learnerIdField, profile: draftSchema }).strict();
const updatePreferencesSchema = z
  .object({
    ...learnerIdField,
    boardId: z.string().optional(),
    grade: z.number().optional(),
    streamId: z.string().nullable().optional(),
    interfaceLanguage: z.string().optional(),
    contentLanguages: z.array(z.string()).optional(),
    learningPreferences: z.array(z.string()).optional(),
  })
  .strict();

function assertDraftValid(draft: AcademicDraft): void {
  const errors = validateAcademicDraft(draft);
  if (errors.length > 0) {
    throw new HttpsError("invalid-argument", errors.join("; "));
  }
}

/**
 * Bounded Firestore catalogue read for onboarding (Phase 5J.5). Equality-free
 * collection scans capped at 50/100/50 rows; archived records excluded.
 * No composite indexes required (Spark-safe).
 */
async function loadOnboardingCatalogue(): Promise<OnboardingCatalogue> {
  const store = db();
  // Page by document id so another board's records cannot silently crowd out a class.
  async function pages(name: string) {
    const docs: FirebaseFirestore.QueryDocumentSnapshot[] = [];
    const query = store.collection(name).limit(100);
    for (;;) {
      const last = docs.at(-1);
      const page = await (last ? query.startAfter(last) : query).get();
      docs.push(...page.docs);
      if (page.size < 100) return { docs };
      if (docs.length >= 2000)
        throw new HttpsError(
          "resource-exhausted",
          "Academic catalogue exceeds the supported size.",
        );
    }
  }
  const [boardsSnap, configsSnap, streamsSnap] = await Promise.all([
    pages("boards"),
    pages("gradeConfigs"),
    pages("streams"),
  ]);
  const isLive = (d: Record<string, unknown>) =>
    !["archived", "inactive", "disabled"].includes(String(d.status)) &&
    d.active !== false &&
    d.isActive !== false;
  const boards = boardsSnap.docs
    .map((doc) => ({ id: doc.id, data: doc.data() as Record<string, unknown> }))
    .filter((row) => isLive(row.data))
    .map((row) => ({
      id: row.id,
      code: typeof row.data.code === "string" ? row.data.code : row.id,
      nameEn: typeof row.data.nameEn === "string" ? row.data.nameEn : null,
      nameHi: typeof row.data.nameHi === "string" ? row.data.nameHi : null,
      shortName: typeof row.data.shortName === "string" ? row.data.shortName : null,
    }));
  const inactiveStreams = new Set(
    streamsSnap.docs.filter((d) => !isLive(d.data())).flatMap((d) => [d.id, d.get("code")]),
  );
  const gradeConfigs = configsSnap.docs
    .map((doc) => doc.data() as Record<string, unknown>)
    .filter(isLive)
    .filter(
      (d) =>
        boards.some((b) => b.id === d.boardId) &&
        typeof d.grade === "number" &&
        Number.isInteger(d.grade) &&
        d.grade >= 1 &&
        d.grade <= 12,
    )
    .filter(
      (d) =>
        !Array.isArray(d.streamIds) ||
        !d.streamIds.length ||
        d.streamIds.some((id) => !inactiveStreams.has(id)),
    )
    .map((d) => ({
      id: typeof d.id === "string" ? d.id : `${String(d.boardId)}_g${String(d.grade)}`,
      boardId: String(d.boardId),
      grade: Number(d.grade),
      streamIds: Array.isArray(d.streamIds)
        ? d.streamIds.filter((s): s is string => typeof s === "string" && !inactiveStreams.has(s))
        : [],
    }))
    .sort((a, b) => a.grade - b.grade || a.boardId.localeCompare(b.boardId));
  const streams = streamsSnap.docs
    .map((doc) => ({ id: doc.id, data: doc.data() as Record<string, unknown> }))
    .filter((row) => isLive(row.data))
    .map((row) => ({
      id: row.id,
      code: typeof row.data.code === "string" ? row.data.code : row.id,
      nameEn: typeof row.data.nameEn === "string" ? row.data.nameEn : null,
      nameHi: typeof row.data.nameHi === "string" ? row.data.nameHi : null,
    }));
  if (!boards.length && (boardsSnap.docs.length || configsSnap.docs.length))
    throw new HttpsError("failed-precondition", "No active education boards.");
  return { boards, gradeConfigs, streams };
}

/**
 * Catalogue for the onboarding wizard (Phase 5J.5): trusted, bounded,
 * verified-user read. Board/grade/stream options derive from Firestore —
 * the client holds no hardcoded defaults. Provisioning is NOT required to
 * read it (the wizard calls it only after provisioning anyway).
 */
export const getOnboardingCatalogue = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    await assertBackendAccountAccess(request);
    requireVerifiedEmail(request);
    return loadOnboardingCatalogue();
  },
);

export const getOnboardingState = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const input = parseInput(getStateSchema, request.data ?? {});
    const target = await resolveTarget(request, input.learnerId);
    const store = db();
    const snap = await store.doc(`studentProfiles/${target.profileId}`).get();

    let access: AccessInfo | null = null;
    if (target.kind === "guardian") {
      access = await store.runTransaction(async (tx) =>
        loadGuardianAccess(tx, target.parentUid!, target.profileId),
      );
    }

    if (!snap.exists) {
      return {
        exists: false,
        profileId: target.profileId,
        kind: target.kind,
        onboardingStatus: "not_started",
        academic: null,
        consentStatus: access?.consentStatus ?? null,
        effectiveAccess: target.kind === "adult" ? true : (access?.effectiveAccess ?? false),
      };
    }
    const data = snap.data() as Record<string, unknown>;
    const onboarding = (data.onboarding ?? {}) as Record<string, unknown>;
    return {
      exists: true,
      profileId: target.profileId,
      kind: target.kind,
      onboardingStatus: typeof onboarding.status === "string" ? onboarding.status : "not_started",
      academic: academicFieldsOf(data),
      completedAt:
        onboarding.completedAt &&
        typeof (onboarding.completedAt as { toDate?: unknown }).toDate === "function"
          ? (onboarding.completedAt as { toDate: () => Date }).toDate().toISOString()
          : null,
      consentStatus: access?.consentStatus ?? null,
      effectiveAccess: target.kind === "adult" ? true : (access?.effectiveAccess ?? false),
    };
  },
);

export const saveOnboardingProgress = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const input = parseInput(saveProgressSchema, request.data);
    // Authorization resolves before catalogue validation so guardian/consent
    // denials keep precedence over academic-input errors (Phase 6 fix).
    const target = await resolveTarget(request, input.learnerId);
    const catalogueForSave = await loadOnboardingCatalogue();
    if (catalogueForSave.boards.length === 0 && catalogueForSave.gradeConfigs.length === 0) {
      assertDraftValid(input.draft as AcademicDraft);
    } else {
      const draft = input.draft as AcademicDraft;
      const legacyErrors = validateAcademicDraft(draft).filter(
        (e) =>
          !/boardId is not a supported board/.test(e) &&
          !/streamId is not a supported senior-secondary stream/.test(e) &&
          !/streamId applies only/.test(e),
      );
      const errors = [...legacyErrors, ...validateDraftAgainstCatalogue(draft, catalogueForSave)];
      if (errors.length > 0) {
        throw new HttpsError("invalid-argument", errors.join("; "));
      }
    }
    const store = db();
    const profileRef = store.doc(`studentProfiles/${target.profileId}`);

    return store.runTransaction(async (tx) => {
      if (target.kind === "guardian") {
        const access = await loadGuardianAccess(tx, target.parentUid!, target.profileId);
        if (!access.effectiveAccess) {
          throw permissionDenied(
            "Guardian consent is required before saving onboarding progress for this learner.",
          );
        }
      }
      const snap = await tx.get(profileRef);
      const now = FieldValue.serverTimestamp();
      const onboarding = {
        status: "in_progress",
        schemaVersion: ONBOARDING_SCHEMA_VERSION,
        currentStep: input.step,
        startedAt: snap.exists
          ? ((snap.data() as { onboarding?: { startedAt?: unknown } }).onboarding?.startedAt ?? now)
          : now,
        completedAt: null,
        updatedAt: now,
      };
      const academic = draftToProfileFields(input.draft as AcademicDraft);
      if (!snap.exists) {
        const displayName =
          typeof target.user.displayName === "string" && target.user.displayName
            ? target.user.displayName
            : "Learner";
        tx.set(profileRef, {
          uid: target.profileId,
          accountKind: "adult-learner",
          status: "active",
          displayName,
          anonymousName: anonymousNameFor(target.profileId),
          boardId: null,
          grade: null,
          streamId: null,
          academicYear: null,
          interfaceLanguage: null,
          contentLanguage: null,
          preferredContentLanguages: [],
          learningPreferences: [],
          learningProgram: null,
          leaderboardOptIn: false,
          publicProfileEnabled: false,
          xpTotal: 0,
          coinBalance: 0,
          level: 1,
          onboarding,
          createdAt: now,
          updatedAt: now,
          schemaVersion: 1,
          ...academic,
        });
      } else {
        tx.update(profileRef, { ...academic, onboarding, updatedAt: now });
        if (target.kind === "adult") {
          // Adoption of a pre-existing self-created profile keeps its fields;
          // academic allowlist fields above are the only writes.
        }
      }
      await writeAudit(tx, {
        action: "onboarding_progress_saved",
        actorUid:
          target.kind === "adult" ? target.profileId : (target.parentUid ?? target.profileId),
        subjectUid: target.profileId,
        step: input.step,
        source: "saveOnboardingProgress",
      });
      return { saved: true, step: input.step, onboardingStatus: "in_progress" };
    });
  },
);

export const completeOnboarding = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const input = parseInput(completeSchema, request.data);
    const catalogueForComplete = await loadOnboardingCatalogue();
    const target = await resolveTarget(request, input.learnerId);
    const store = db();
    const profileRef = store.doc(`studentProfiles/${target.profileId}`);

    return store.runTransaction(async (tx) => {
      if (target.kind === "guardian") {
        const access = await loadGuardianAccess(tx, target.parentUid!, target.profileId);
        if (!access.effectiveAccess) {
          throw permissionDenied(
            "Valid guardian consent is required before completing onboarding for this learner.",
          );
        }
      }
      const snap = await tx.get(profileRef);
      const existing = snap.exists ? (snap.data() as Record<string, unknown>) : {};
      const existingOnboarding = (existing.onboarding ?? {}) as Record<string, unknown>;
      if (existingOnboarding.status === "complete") {
        return {
          alreadyCompleted: true,
          completedAt:
            existingOnboarding.completedAt &&
            typeof (existingOnboarding.completedAt as { toDate?: unknown }).toDate === "function"
              ? (existingOnboarding.completedAt as { toDate: () => Date }).toDate().toISOString()
              : null,
          academic: academicFieldsOf(existing),
        };
      }

      const merged: AcademicDraft = {
        ...(academicFieldsOf(existing) as AcademicDraft),
        ...(input.profile as AcademicDraft),
      };
      // academicFieldsOf uses nulls for unset fields; normalize before validation.
      if (merged.streamId === null) delete merged.streamId;
      if (merged.boardId === null) delete merged.boardId;
      if (merged.grade === null) delete merged.grade;
      if (merged.interfaceLanguage === null) delete merged.interfaceLanguage;
      if (Array.isArray(merged.contentLanguages) && merged.contentLanguages.length === 0) {
        delete merged.contentLanguages;
      }
      const validation = validateCompleteProfileCatalogue(merged, catalogueForComplete);
      if (!validation.valid) {
        throw new HttpsError("invalid-argument", validation.errors.join("; "));
      }
      const profile = validation.profile;
      const now = FieldValue.serverTimestamp();
      const onboarding = {
        status: "complete",
        schemaVersion: ONBOARDING_SCHEMA_VERSION,
        currentStep: null,
        startedAt: existingOnboarding.startedAt ?? now,
        completedAt: now,
        updatedAt: now,
      };
      const academic = {
        learningProgram: profile.learningProgram,
        boardId: profile.boardId,
        grade: profile.grade,
        streamId: profile.streamId,
        interfaceLanguage: profile.interfaceLanguage,
        contentLanguage: profile.contentLanguages[0] ?? null,
        preferredContentLanguages: profile.contentLanguages,
        learningPreferences: profile.learningPreferences,
        academicYear: academicYearFor(new Date()),
      };
      if (!snap.exists) {
        const displayName =
          typeof target.user.displayName === "string" && target.user.displayName
            ? target.user.displayName
            : "Learner";
        tx.set(profileRef, {
          uid: target.profileId,
          accountKind: "adult-learner",
          status: "active",
          displayName,
          anonymousName: anonymousNameFor(target.profileId),
          leaderboardOptIn: false,
          publicProfileEnabled: false,
          xpTotal: 0,
          coinBalance: 0,
          level: 1,
          onboarding,
          createdAt: now,
          updatedAt: now,
          schemaVersion: 1,
          ...academic,
        });
      } else {
        tx.update(profileRef, { ...academic, onboarding, updatedAt: now });
      }
      await writeAudit(tx, {
        action: "onboarding_completed",
        actorUid:
          target.kind === "adult" ? target.profileId : (target.parentUid ?? target.profileId),
        subjectUid: target.profileId,
        source: "completeOnboarding",
      });
      return {
        alreadyCompleted: false,
        completedAt: null,
        academic: {
          learningProgram: profile.learningProgram,
          boardId: profile.boardId,
          grade: profile.grade,
          streamId: profile.streamId,
          interfaceLanguage: profile.interfaceLanguage,
          contentLanguages: profile.contentLanguages,
          learningPreferences: profile.learningPreferences,
        },
      };
    });
  },
);

export const updateAcademicPreferences = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const input = parseInput(updatePreferencesSchema, request.data);
    const catalogueForUpdate = await loadOnboardingCatalogue();
    const target = await resolveTarget(request, input.learnerId);
    const store = db();
    const profileRef = store.doc(`studentProfiles/${target.profileId}`);

    return store.runTransaction(async (tx) => {
      if (target.kind === "guardian") {
        const access = await loadGuardianAccess(tx, target.parentUid!, target.profileId);
        if (!access.effectiveAccess) {
          throw permissionDenied(
            "Valid guardian consent is required to update this learner's academic preferences.",
          );
        }
      }
      const snap = await tx.get(profileRef);
      if (!snap.exists) {
        throw new HttpsError(
          "failed-precondition",
          "Complete onboarding before updating preferences.",
        );
      }
      const existing = snap.data() as Record<string, unknown>;
      const existingOnboarding = (existing.onboarding ?? {}) as Record<string, unknown>;
      if (existingOnboarding.status !== "complete") {
        throw new HttpsError(
          "failed-precondition",
          "Complete onboarding before updating preferences.",
        );
      }
      const patchDraft: AcademicDraft = {
        boardId: input.boardId,
        grade: input.grade,
        streamId: input.streamId,
        interfaceLanguage: input.interfaceLanguage,
        contentLanguages: input.contentLanguages,
        learningPreferences: input.learningPreferences,
      };
      const merged: AcademicDraft = {
        ...(academicFieldsOf(existing) as AcademicDraft),
        ...Object.fromEntries(Object.entries(patchDraft).filter(([, v]) => v !== undefined)),
      };
      if (merged.streamId === null && merged.grade !== undefined && merged.grade < 11) {
        delete merged.streamId;
      }
      const validation = validateCompleteProfileCatalogue(merged, catalogueForUpdate);
      if (!validation.valid) {
        throw new HttpsError("invalid-argument", validation.errors.join("; "));
      }
      const profile = validation.profile;
      const now = FieldValue.serverTimestamp();
      tx.update(profileRef, {
        learningProgram: profile.learningProgram,
        boardId: profile.boardId,
        grade: profile.grade,
        streamId: profile.streamId,
        interfaceLanguage: profile.interfaceLanguage,
        contentLanguage: profile.contentLanguages[0] ?? null,
        preferredContentLanguages: profile.contentLanguages,
        learningPreferences: profile.learningPreferences,
        academicYear: academicYearFor(new Date()),
        onboarding: { ...existingOnboarding, updatedAt: now },
        updatedAt: now,
      });
      await writeAudit(tx, {
        action: "academic_preferences_updated",
        actorUid:
          target.kind === "adult" ? target.profileId : (target.parentUid ?? target.profileId),
        subjectUid: target.profileId,
        source: "updateAcademicPreferences",
      });
      return { updated: true, academic: profile };
    });
  },
);
