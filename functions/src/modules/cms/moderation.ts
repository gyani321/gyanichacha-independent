import { createHash } from "node:crypto";
import { FieldValue, FieldPath } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { z } from "zod";
import { parseInput } from "../../utils/validation";
import { permissionDenied, notFound } from "../../utils/errors";
import { db } from "../accounts/provisioning";
import { resolveLearner, reportableResource } from "../learning/learning";
import { loadOwnAttempt } from "../learning/assessments";
import { isoOf, isSuperAdmin, loadCmsCaller, notify, failedPrecondition } from "./shared";
import { docId, reasonSchema, recordAction, requireVersion, versionOf } from "./publishing";

const options = { enforceAppCheck: false, cors: true };
const report = z
  .object({
    contentId: docId,
    revisionId: docId,
    learnerId: docId.optional(),
    attemptId: docId.optional(),
    kind: z.enum(["resource", "question", "assessment"]),
    category: z.enum([
      "incorrect",
      "answer",
      "incomplete",
      "broken",
      "inappropriate",
      "copyright",
      "other",
    ]),
    description: z.string().trim().max(600).optional(),
  })
  .strict();

export const reportContent = onCall(options, async (req) => {
  const input = parseInput(report, req.data);
  const learner = await resolveLearner(req, input.learnerId);
  const { kind, contentId, revisionId } = input;
  const store = db();
  let live: FirebaseFirestore.DocumentSnapshot | undefined;
  if (kind === "resource") {
    live = await reportableResource(learner, contentId, revisionId);
  } else {
    if (!input.attemptId) throw permissionDenied();
    const { data } = await loadOwnAttempt(learner, input.attemptId);
    const valid =
      kind === "assessment"
        ? data.assessmentId === contentId &&
          (data.assessmentRevisionId ?? contentId + "-r1") === revisionId
        : Array.isArray(data.questions) &&
          data.questions.some((q) => q.contentId === contentId && q.revisionId === revisionId);
    if (!valid) throw permissionDenied("This item was not delivered in your attempt.");
  }
  const id = createHash("sha256")
    .update(JSON.stringify([learner.uid, kind, contentId, revisionId]))
    .digest("hex");
  const ref = store.doc("contentReports/" + id),
    rate = store.doc("reportLimits/" + learner.uid);
  return store.runTransaction(async (tx) => {
    if (live) requireVersion(await tx.get(live.ref), versionOf(live));
    if ((await tx.get(ref)).exists)
      throw new HttpsError("already-exists", "Report already received.");
    const limit = await tx.get(rate),
      now = Date.now();
    const timestamps = (limit.get("recent") ?? ([] as number[])).filter(
      (t: number) => t > now - 3600000,
    );
    if (timestamps.length >= 5)
      throw new HttpsError("resource-exhausted", "Hourly report limit reached.");
    tx.set(rate, { recent: [...timestamps, now] });
    tx.create(ref, {
      contentId,
      revisionId,
      kind,
      category: input.category,
      description: input.description ?? "",
      reporterUid: learner.uid,
      status: "open",
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return { received: true };
  });
});

const decisions = z.enum(["investigating", "dismissed", "corrections", "resolved"]);
const moderation = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("list"), cursor: docId.optional() }).strict(),
  z
    .object({
      operation: z.literal("decide"),
      id: docId,
      decision: decisions,
      reason: reasonSchema,
      expectedVersion: z.string().max(100),
    })
    .strict(),
  z.object({ operation: z.literal("release"), revisionId: docId, reason: reasonSchema }).strict(),
]);

export const contentModeration = onCall(options, async (req) => {
  const caller = await loadCmsCaller(req);
  if (!isSuperAdmin(caller)) throw permissionDenied();
  const input = parseInput(moderation, req.data),
    store = db();
  if (input.operation === "list") {
    let query = store.collection("contentReports").orderBy(FieldPath.documentId());
    if (input.cursor) query = query.startAfter(input.cursor);
    const snap = await query.limit(51).get();
    return {
      items: snap.docs.slice(0, 50).map((d) => ({
        id: d.id,
        version: versionOf(d),
        contentId: d.get("contentId"),
        revisionId: d.get("revisionId"),
        kind: d.get("kind"),
        category: d.get("category"),
        description: d.get("description"),
        status: d.get("status"),
        reason: d.get("reason") ?? null,
        createdAt: isoOf(d.get("createdAt")),
        updatedAt: isoOf(d.get("updatedAt")),
      })),
      nextCursor: snap.size > 50 ? snap.docs[49]!.id : null,
    };
  }
  return store.runTransaction(async (tx) => {
    const now = FieldValue.serverTimestamp();
    if (input.operation === "release") {
      const snap = await tx.get(store.doc("contentRevisions/" + input.revisionId));
      if (!snap.exists) throw notFound("Revision");
      const control = await tx.get(store.doc("contentControls/" + snap.get("contentId")));
      if (control.get("hold") !== true) throw failedPrecondition("No administrative hold.");
      tx.update(control.ref, { hold: false, updatedBy: caller.uid, updatedAt: now });
      await recordAction(tx, caller, "content_hold_released", snap.data()!, input.reason);
      return { released: true };
    }
    const snap = await tx.get(store.doc("contentReports/" + input.id));
    if (!snap.exists) throw notFound("Report");
    requireVersion(snap, input.expectedVersion);
    const row = snap.data()!;
    const target = await tx.get(
      store.doc(
        row.kind === "assessment"
          ? "assessments/" + row.contentId
          : "contentRevisions/" + row.revisionId,
      ),
    );
    if (!target.exists) throw notFound("Content");
    const owner = target.get("contributorUid") ?? target.get("createdBy");
    tx.update(snap.ref, {
      status: input.decision,
      reason: input.reason,
      actorUid: caller.uid,
      updatedAt: now,
    });
    await recordAction(
      tx,
      caller,
      "report_" + input.decision,
      { contentId: row.contentId, revisionId: row.revisionId, contributorUid: owner },
      input.reason,
      { reportId: snap.id },
    );
    if (input.decision === "corrections")
      await notify(tx, owner, "corrections", "Correction requested", input.reason, row.revisionId);
    return { status: input.decision };
  });
});
