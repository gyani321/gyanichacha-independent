import {
  authorizeWrite,
  capabilities,
  covered,
  docId,
  reasonSchema,
  recordAction,
  requireVersion,
  stale,
} from "./publishing";
import { assertQuestionIntegrity, checkQuestion, validatePublication } from "./content";
import { matchesMaterialAsset } from "./validate";
import { FieldValue } from "firebase-admin/firestore";
import { onCall, HttpsError, type CallableRequest } from "firebase-functions/v2/https";
import { z } from "zod";
import { parseInput } from "../../utils/validation";
import { permissionDenied } from "../../utils/errors";
import { db } from "../accounts/provisioning";
import {
  failedPrecondition,
  isoOf,
  isSuperAdmin,
  loadCmsCaller,
  notify,
  type CmsCaller,
} from "./shared";
import { canTransition, type RevisionStatus } from "./workflow";

// Optional legacy review remains available independently of direct publication.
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
  revisionId: docId,
  qualityConfirmed: z.boolean().optional(),
  comment: z.string().trim().max(2000).optional(),
});

async function loadRevision(revisionId: string) {
  const snap = await db().doc(`contentRevisions/${revisionId}`).get();
  if (!snap.exists) throw new HttpsError("not-found", "Content revision was not found.");
  if (snap.get("supersededBy")) throw stale();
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
    .filter((d) => !d.get("supersededBy"))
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
    await recordAction(tx, caller, "content_review_started", data);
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
    await recordAction(tx, caller, action, data, input.comment ?? null, {
      selfReviewOverride: self && target === "approved",
    });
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

const publishInput = z
  .object({ revisionId: docId, expectedVersion: z.string().max(100).optional() })
  .strict();

export const publishRevision = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await loadCmsCaller(request);
  const input = parseInput(publishInput, request.data);
  const store = db(),
    ref = store.doc("contentRevisions/" + input.revisionId);
  return store.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw stale();
    const data = snap.data()!;
    await authorizeWrite(tx, caller, data, true);
    const contentId = String(data.contentId);
    const control = await tx.get(store.doc("contentControls/" + contentId));
    const live = await tx.get(store.doc("publishedContent/" + contentId));
    if (control.get("hold") === true)
      throw permissionDenied("Clear the administrative hold first.");
    if (live.get("revisionId") === snap.id && data.status === "published")
      return { status: "published", contentId };
    if (
      !canTransition(data.status, "published") ||
      data.publishedAt ||
      data.discarded ||
      data.supersededBy
    )
      throw failedPrecondition("Create a draft before publishing this revision.");
    if (input.expectedVersion || data.status !== "approved")
      requireVersion(snap, input.expectedVersion);
    const history = await tx.get(
      store.collection("contentRevisions").where("contentId", "==", contentId),
    );
    if (
      history.docs.some((d) => !d.get("discarded") && d.get("revisionNumber") > data.revisionNumber)
    )
      throw stale();
    const key =
      data.type === "question" ? await tx.get(store.doc("questionKeys/" + snap.id)) : null;
    if (key) assertQuestionIntegrity(data, key.data(), snap.id);
    const payload = await validatePublication(caller, data, key?.data());
    await checkQuestion(tx, data.curriculumId, payload.statementHash, contentId);
    for (const id of [data.assetId, ...(data.imageAssetIds ?? [])].filter(Boolean)) {
      const asset = await tx.get(store.doc("assets/" + docId.parse(id)));
      if (
        asset.get("status") !== "verified" ||
        !matchesMaterialAsset(data.type, data.resourceKind, asset.get("kind")) ||
        (caller.role === "contributor" && asset.get("ownerUid") !== caller.uid)
      )
        throw failedPrecondition("Verified asset required.");
    }
    if (data.type === "question_set") {
      const ids = data.questionItems.map(
        (item: { questionRevisionId: string }) => item.questionRevisionId,
      ) as string[];
      const qs = await tx.getAll(...ids.map((id) => store.doc("contentRevisions/" + id)));
      const pubs = await tx.getAll(
        ...qs.map((q) => store.doc("publishedContent/" + q.get("contentId"))),
      );
      const keys = await tx.getAll(...ids.map((id) => store.doc("questionKeys/" + id)));
      qs.forEach((q, i) => {
        if (
          q.get("status") !== "published" ||
          pubs[i]?.get("revisionId") !== q.id ||
          q.get("curriculumId") !== data.curriculumId ||
          q.get("subjectId") !== data.subjectId
        )
          throw failedPrecondition("Select current published questions.");
        assertQuestionIntegrity(q.data()!, keys[i]?.data(), q.id);
      });
    }
    const policy = await tx.get(store.doc("accessPolicies/resource:" + contentId));
    if (
      !policy.exists &&
      (live.get("restricted") || live.get("accessPolicy") || control.get("policyRequired"))
    )
      throw failedPrecondition("Check existing access policy.");
    const now = FieldValue.serverTimestamp();
    tx.update(ref, {
      ...payload,
      status: "published",
      publishedBy: caller.uid,
      publishedAt: now,
      publicationMethod: "direct",
      updatedAt: now,
    });
    tx.set(live.ref, {
      ...(policy.exists
        ? {
            accessPolicy: policy.get("accessPolicy"),
            restricted: policy.get("restricted"),
            offerVersion: policy.get("version"),
          }
        : {}),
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
    await recordAction(tx, caller, "content_published", data, null, {
      method: "direct",
      previousRevisionId: live.get("revisionId") ?? null,
    });
    await notify(
      tx,
      String(data.contributorUid),
      "content_published",
      "Content published",
      "The revision is now published.",
      snap.id,
    );
    return { status: "published", contentId };
  });
});

export const unpublishContent = onCall({ enforceAppCheck: false, cors: true }, async (req) => {
  const caller = await loadCmsCaller(req);
  const { revisionId, reason, hold } = parseInput(
    z.object({ revisionId: docId, reason: reasonSchema, hold: z.boolean().optional() }).strict(),
    req.data,
  );
  const store = db();
  return store.runTransaction(async (tx) => {
    const snap = await tx.get(store.doc("contentRevisions/" + revisionId));
    if (!snap.exists) throw stale();
    const data = snap.data()!;
    await authorizeWrite(tx, caller, data, true, true);
    const live = await tx.get(store.doc("publishedContent/" + data.contentId));
    if (live.get("revisionId") !== revisionId || data.status !== "published") throw stale();
    if (hold && !isSuperAdmin(caller)) throw permissionDenied();
    const held = isSuperAdmin(caller) && (data.contributorUid !== caller.uid || hold === true);
    tx.set(
      store.doc("contentControls/" + data.contentId),
      {
        hold: held,
        removedRevisionId: revisionId,
        policyRequired: !!live.get("accessPolicy") || !!live.get("restricted"),
        updatedBy: caller.uid,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    // Only remove the delivery projection. The publication and key remain immutable.
    tx.delete(live.ref);
    await recordAction(tx, caller, "content_unpublished", data, reason, { hold: held });
    await notify(
      tx,
      String(data.contributorUid),
      "content_unpublished",
      "Content unpublished",
      reason,
      revisionId,
    );
    return { status: "unpublished", held };
  });
});

export const listPublishedContent = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const caller = await loadCmsCaller(request);
    const access = await capabilities(caller);
    if (!access.canAuthor && caller.role !== "admin" && caller.role !== "reviewer")
      throw permissionDenied("CMS access required.");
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
    const sorted = snap.docs
      .filter(
        (d) =>
          caller.role !== "contributor" ||
          (d.get("contributorUid") === caller.uid && covered(access.scopes, d.data())),
      )
      .sort((a, b) => {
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
