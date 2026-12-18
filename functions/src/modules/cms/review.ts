import { FieldValue } from "firebase-admin/firestore";
import { onCall, HttpsError, type CallableRequest } from "firebase-functions/v2/https";
import { z } from "zod";
import { parseInput } from "../../utils/validation";
import { permissionDenied } from "../../utils/errors";
import { db } from "../accounts/provisioning";
import {
  assertParentChainValid,
  auditInTx,
  failedPrecondition,
  isoOf,
  isSuperAdmin,
  loadCmsCaller,
  loadCurriculumRef,
  notify,
  type CmsCaller,
} from "./shared";
import { canTransition, type RevisionStatus } from "./workflow";

/**
 * Review & publishing (Phase 5G). Reviewers (or super-admin) work the queue;
 * only a verified active super-admin can review their own work. Publishing is super-admin only
 * and verifies the exact approved revision, parent chain, verified assets
 * and license declaration inside the transaction. Publishing writes the
 * `publishedContent` projection; unpublished/archived revisions are removed
 * from it. Emergency unpublish records a reason and audits/notifies.
 */

function isAuthor(data: Record<string, unknown>, uid: string) {
  return (
    data.contributorUid === uid || (Array.isArray(data.authorUids) && data.authorUids.includes(uid))
  );
}

function assertReviewer(caller: CmsCaller): void {
  if (caller.role !== "reviewer" && !isSuperAdmin(caller)) {
    throw permissionDenied("Only reviewers (or a super-admin) may review content.");
  }
}

const decisionInput = z.object({
  revisionId: z.string().trim().min(1).max(300),
  qualityConfirmed: z.boolean().optional(),
  comment: z.string().trim().max(2000).optional(),
});

async function loadRevision(revisionId: string) {
  const snap = await db().doc(`contentRevisions/${revisionId}`).get();
  if (!snap.exists) throw new HttpsError("not-found", "Content revision was not found.");
  return { ref: snap.ref, version: snap.updateTime!, data: snap.data() as Record<string, unknown> };
}

export const listReviewQueue = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await loadCmsCaller(request);
  assertReviewer(caller);
  const input = parseInput(
    z.object({
      type: z.string().trim().max(40).optional(),
      curriculumId: z.string().trim().min(1).max(200).optional(),
      contributorUid: z.string().trim().min(1).max(200).optional(),
      status: z.enum(["submitted", "under_review"]).optional(),
      limit: z.number().int().min(1).max(50).optional(),
    }),
    request.data ?? {},
  );
  // Phase 5J.3: equality-only + in-memory sort (composite-index fix).
  let query = db()
    .collection("contentRevisions")
    .where("status", "in", input.status ? [input.status] : ["submitted", "under_review"]);
  if (input.type) query = query.where("type", "==", input.type);
  if (input.curriculumId) query = query.where("curriculumId", "==", input.curriculumId);
  if (input.contributorUid) query = query.where("contributorUid", "==", input.contributorUid);
  let snap: FirebaseFirestore.QuerySnapshot;
  try {
    snap = await query.limit(500).get();
  } catch (error) {
    // Structured diagnostics without PII: distinguishes genuine empty
    // queues from backend/query failures (e.g. missing composite index
    // when filters combine) — errors still propagate to the caller.
    console.error("[review-queue] query failed", {
      code: error && typeof error === "object" && "code" in error ? String(error.code) : "unknown",
      hasTypeFilter: Boolean(input.type),
      hasCurriculumFilter: Boolean(input.curriculumId),
      hasContributorFilter: Boolean(input.contributorUid),
    });
    throw error;
  }
  const items = snap.docs
    .map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }))
    .sort((a, b) => {
      const ams =
        (a.data.updatedAt as { toDate?: () => Date } | undefined)?.toDate?.()?.getTime() ?? 0;
      const bms =
        (b.data.updatedAt as { toDate?: () => Date } | undefined)?.toDate?.()?.getTime() ?? 0;
      return ams - bms;
    })
    .slice(0, Math.min(input.limit ?? 20, 50))
    .map((row) => ({
      id: row.id,
      contentId: row.data.contentId,
      type: row.data.type,
      titleEn: row.data.titleEn,
      titleHi: row.data.titleHi ?? null,
      language: row.data.language,
      curriculumId: row.data.curriculumId,
      chapterId: row.data.chapterId ?? null,
      topicId: row.data.topicId ?? null,
      contributorUid: row.data.contributorUid,
      isOwnSubmission: isAuthor(row.data, caller.uid),
      actionable: !isAuthor(row.data, caller.uid) || isSuperAdmin(caller),
      status: row.data.status,
      reviewerUid: row.data.reviewerUid ?? null,
      revisionNumber: row.data.revisionNumber,
      ownershipDeclaration: row.data.ownershipDeclaration,
      updatedAt: isoOf(row.data.updatedAt),
    }));
  return { items };
});

export const startReview = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await loadCmsCaller(request);
  assertReviewer(caller);
  const input = parseInput(decisionInput.omit({ comment: true }), request.data ?? {});
  const { ref, data, version } = await loadRevision(input.revisionId);
  if (isAuthor(data, caller.uid) && !isSuperAdmin(caller)) {
    throw permissionDenied("You cannot review your own submission.");
  }
  const from = String(data.status) as RevisionStatus;
  if (!canTransition(from, "under_review")) {
    throw failedPrecondition(`Content in status ${from} cannot enter review.`);
  }
  await db().runTransaction(async (tx) => {
    if (!(await tx.get(ref)).updateTime?.isEqual(version))
      throw failedPrecondition("Revision changed. Refresh before continuing.");
    tx.update(ref, {
      status: "under_review",
      reviewerUid: caller.uid,
      updatedAt: FieldValue.serverTimestamp(),
    });
    await auditInTx(
      tx,
      caller.uid,
      "content_review_started",
      String(data.contributorUid),
      `revision:${input.revisionId}`,
    );
  });
  return { status: "under_review" };
});

async function decide(
  request: CallableRequest,
  target: "approved" | "changes_requested" | "rejected",
  action: string,
) {
  const caller = await loadCmsCaller(request);
  assertReviewer(caller);
  const input = parseInput(decisionInput, request.data ?? {});
  const { ref, data, version } = await loadRevision(input.revisionId);
  if (isAuthor(data, caller.uid) && !isSuperAdmin(caller)) {
    throw permissionDenied("You cannot review your own submission.");
  }
  const self = isAuthor(data, caller.uid);
  if (self && target === "approved" && (!input.qualityConfirmed || !input.comment?.trim()))
    throw failedPrecondition("Confirm quality and provide a self-approval reason.");
  const assigned = data.reviewerUid === caller.uid || isSuperAdmin(caller);
  if (!assigned) {
    throw permissionDenied(
      "Only the assigned reviewer (or a super-admin) may decide this revision.",
    );
  }
  const from = String(data.status) as RevisionStatus;
  if (!canTransition(from, target)) {
    throw failedPrecondition(`Content in status ${from} cannot move to ${target}.`);
  }
  await db().runTransaction(async (tx) => {
    if (!(await tx.get(ref)).updateTime?.isEqual(version))
      throw failedPrecondition("Revision changed. Refresh before continuing.");
    tx.update(ref, {
      status: target,
      reviewComment: input.comment ?? null,
      selfReviewOverride: self && target === "approved",
      reviewedBy: caller.uid,
      reviewedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    await auditInTx(
      tx,
      caller.uid,
      action,
      String(data.contributorUid),
      `revision:${input.revisionId}`,
      {
        revisionId: input.revisionId,
        selfReviewOverride: self && target === "approved",
        reason: input.comment ?? null,
      },
    );
    await notify(
      tx,
      String(data.contributorUid),
      action,
      `Content ${target.replace("_", " ")}`,
      input.comment ?? "Your submission status changed. Open the contributor studio for details.",
      input.revisionId,
    );
  });
  return { status: target };
}

export const approveRevision = onCall({ enforceAppCheck: false, cors: true }, async (request) =>
  decide(request, "approved", "content_approved"),
);
export const requestRevisionChanges = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => decide(request, "changes_requested", "content_changes_requested"),
);
export const rejectRevision = onCall({ enforceAppCheck: false, cors: true }, async (request) =>
  decide(request, "rejected", "content_rejected"),
);

const publishInput = z.object({
  revisionId: z.string().trim().min(1).max(300),
});

export const publishRevision = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await loadCmsCaller(request);
  if (!isSuperAdmin(caller)) {
    throw permissionDenied("Only a super-admin may publish content.");
  }
  const input = parseInput(publishInput, request.data ?? {});
  const store = db();
  const { ref, data, version } = await loadRevision(input.revisionId);
  if (String(data.status) !== "approved") {
    throw failedPrecondition("Only an approved revision can be published.");
  }
  const curriculum = await loadCurriculumRef(store, String(data.curriculumId));
  await assertParentChainValid(
    store,
    curriculum,
    typeof data.chapterId === "string" ? data.chapterId : null,
    typeof data.topicId === "string" ? data.topicId : null,
  );
  if (!data.ownershipDeclaration || String(data.ownershipDeclaration).trim().length < 10) {
    throw failedPrecondition("Publishing requires an ownership/license declaration.");
  }
  // File-based content must reference verified assets (never pending files).
  for (const assetId of [
    data.assetId,
    ...(Array.isArray(data.imageAssetIds) ? data.imageAssetIds : []),
  ]) {
    if (typeof assetId === "string" && assetId.length > 0) {
      const assetSnap = await store.doc(`assets/${assetId}`).get();
      if (
        !assetSnap.exists ||
        (assetSnap.data() as Record<string, unknown>).status !== "verified"
      ) {
        throw failedPrecondition("Publishing requires verified file assets.");
      }
    }
  }
  const contentId = String(data.contentId);
  await store.runTransaction(async (tx) => {
    const current = await tx.get(ref);
    const currentData = current.data() as Record<string, unknown>;
    if (!current.updateTime?.isEqual(version) || String(currentData.status) !== "approved") {
      throw failedPrecondition("This revision is no longer approved (stale approval).");
    }
    if (
      typeof data.reviewedBy === "string" &&
      isAuthor(data, data.reviewedBy) &&
      (!data.selfReviewOverride || !data.reviewComment)
    )
      throw failedPrecondition("Missing self-review record.");
    if (
      data.type === "question" &&
      !(await tx.get(store.doc(`questionKeys/${input.revisionId}`))).exists
    )
      throw failedPrecondition("Missing question key.");
    if (data.type === "question_set") {
      const items = data.questionItems as { questionRevisionId: string }[];
      if (!items?.length) throw failedPrecondition("Question set is empty.");
      const questions = await tx.getAll(
        ...items.map((i) => store.doc(`contentRevisions/${i.questionRevisionId}`)),
      );
      if (
        questions.some(
          (q) =>
            q.get("type") !== "question" ||
            !["approved", "published"].includes(q.get("status")) ||
            q.get("curriculumId") !== data.curriculumId,
        )
      )
        throw failedPrecondition("Check question set references before publication.");
    }
    // Supersede any previously published revision of this content.
    const previous = await tx.get(
      store
        .collection("contentRevisions")
        .where("contentId", "==", contentId)
        .where("status", "==", "published"),
    );
    if (
      previous.docs.some((doc) => Number(doc.get("revisionNumber")) >= Number(data.revisionNumber))
    )
      throw failedPrecondition("A newer revision is already published.");
    for (const doc of previous.docs) {
      tx.update(doc.ref, {
        status: "unpublished",
        unpublishReason: "Superseded by a newer published revision.",
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
    tx.update(ref, {
      status: "published",
      publishedBy: caller.uid,
      publishedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    tx.set(store.doc(`publishedContent/${contentId}`), {
      contentId,
      revisionId: input.revisionId,
      type: data.type,
      curriculumId: data.curriculumId,
      chapterId: data.chapterId ?? null,
      topicId: data.topicId ?? null,
      boardId: data.boardId ?? null,
      grade: data.grade ?? null,
      subjectId: data.subjectId ?? null,
      titleEn: data.titleEn,
      titleHi: data.titleHi ?? null,
      descriptionEn: data.descriptionEn ?? null,
      descriptionHi: data.descriptionHi ?? null,
      language: data.language,
      difficulty: data.difficulty ?? null,
      videoSourceType: data.videoSourceType ?? null,
      assetId: data.assetId ?? null,
      externalVideoId: data.externalVideoId ?? null,
      resourceKind: data.resourceKind ?? null,
      durationSec: data.durationSec ?? null,
      readingMinutes: data.readingMinutes ?? null,
      contributorUid: data.contributorUid,
      publishedBy: caller.uid,
      publishedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    await auditInTx(
      tx,
      caller.uid,
      "content_published",
      String(data.contributorUid),
      `revision:${input.revisionId}`,
    );
    await notify(
      tx,
      String(data.contributorUid),
      "content_published",
      "Content published",
      "Your approved content is now published.",
      input.revisionId,
    );
  });
  return { status: "published", contentId };
});

export const unpublishContent = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await loadCmsCaller(request);
  if (!isSuperAdmin(caller)) {
    throw permissionDenied("Only a super-admin may unpublish content.");
  }
  const input = parseInput(
    z.object({
      revisionId: z.string().trim().min(1).max(300),
      reason: z.string().trim().min(1).max(1000),
    }),
    request.data ?? {},
  );
  const store = db();
  const { ref, data, version } = await loadRevision(input.revisionId);
  if (String(data.status) !== "published") {
    throw failedPrecondition("Only published content can be unpublished.");
  }
  const contentId = String(data.contentId);
  await store.runTransaction(async (tx) => {
    if (!(await tx.get(ref)).updateTime?.isEqual(version))
      throw failedPrecondition("Revision changed. Refresh before continuing.");
    tx.update(ref, {
      status: "unpublished",
      unpublishReason: input.reason,
      unpublishedBy: caller.uid,
      unpublishedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    tx.delete(store.doc(`publishedContent/${contentId}`));
    await auditInTx(
      tx,
      caller.uid,
      "content_unpublished",
      String(data.contributorUid),
      `revision:${input.revisionId}`,
    );
    await notify(
      tx,
      String(data.contributorUid),
      "content_unpublished",
      "Content unpublished",
      input.reason,
      input.revisionId,
    );
  });
  return { status: "unpublished" };
});

export const listPublishedContent = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const caller = await loadCmsCaller(request);
    if (caller.role === "student" || caller.role === "parent") {
      // Phase 6 student APIs will expose published content deliberately;
      // CMS callables stay staff/contributor-only in this sprint.
      throw permissionDenied(
        "Published-content listings are available through student experiences in a later phase.",
      );
    }
    const input = parseInput(
      z.object({
        type: z.string().trim().max(40).optional(),
        curriculumId: z.string().trim().min(1).max(200).optional(),
        limit: z.number().int().min(1).max(50).optional(),
      }),
      request.data ?? {},
    );
    // Phase 5J.3: equality-only + in-memory sort (composite-index fix).
    let query: FirebaseFirestore.Query = db().collection("publishedContent");
    if (input.type) query = query.where("type", "==", input.type);
    if (input.curriculumId) query = query.where("curriculumId", "==", input.curriculumId);
    const snap = await query.limit(500).get();
    const sorted = [...snap.docs].sort((a, b) => {
      const ams =
        (a.data().publishedAt as { toDate?: () => Date } | undefined)?.toDate?.()?.getTime() ?? 0;
      const bms =
        (b.data().publishedAt as { toDate?: () => Date } | undefined)?.toDate?.()?.getTime() ?? 0;
      return bms - ams;
    });
    return {
      items: sorted.slice(0, Math.min(input.limit ?? 20, 50)).map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          ...data,
          publishedAt: isoOf(data.publishedAt),
          updatedAt: isoOf(data.updatedAt),
        };
      }),
    };
  },
);
