import { deliverableAssessments } from "./assessment-editor";
import { onCall, type CallableRequest } from "firebase-functions/v2/https";
import { FieldPath, FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { db } from "../accounts/provisioning";
import { parseInput } from "../../utils/validation";
import { permissionDenied, notFound } from "../../utils/errors";
import { auditInTx, failedPrecondition, isSuperAdmin, isoOf, loadCmsCaller } from "../cms/shared";
import { isStudentResourceType } from "./progress-model";
import { resolveLearner, loadEligibleCurricula, languageAllowed } from "./learning";
import {
  accessFor,
  academicMatch,
  identifier,
  initialPlans,
  membershipState,
  planSchema,
  policyOf,
  policySchema,
  restricted,
  rewardKey,
} from "./access";
import { BADGE_DEFINITIONS } from "./gamification-config";

const options = { enforceAppCheck: false, cors: true };
async function admin(request: CallableRequest) {
  const caller = await loadCmsCaller(request);
  if (!isSuperAdmin(caller)) throw permissionDenied();
  return caller.uid;
}
const change = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("plan"), plan: planSchema }).strict(),
  z
    .object({
      kind: z.enum(["resource", "assessment"]),
      id: identifier,
      version: z.number().int().nonnegative(),
      policy: policySchema,
    })
    .strict(),
]);
export const configureMembership = onCall(options, async (request) => {
  const uid = await admin(request);
  const input = parseInput(change, request.data);
  const store = db();
  return store.runTransaction(async (tx) => {
    const now = FieldValue.serverTimestamp();
    let key: string;
    let value: Record<string, unknown>;
    if (input.kind === "plan") {
      const plan = input.plan;
      key = plan.id;
      const ref = store.doc("membershipPlans/" + key);
      const current = await tx.get(ref);
      if ((current.get("version") ?? 0) !== plan.version)
        throw failedPrecondition("Reload the current plan.");
      if (plan.curriculumId && !(await tx.get(store.doc("curricula/" + plan.curriculumId))).exists)
        throw notFound("Curriculum");
      value = { ...plan, version: plan.version + 1 };
      tx.set(ref, value);
    } else {
      const assessment = input.kind === "assessment";
      const target = await tx.get(
        store.doc((assessment ? "assessments/" : "contentRevisions/") + input.id),
      );
      if (
        !target.exists ||
        (!assessment && !isStudentResourceType(target.get("type"))) ||
        target.get("status") === "archived"
      )
        throw notFound("Resource");
      const id = assessment ? input.id : String(target.get("contentId"));
      key = input.kind + ":" + id;
      const ref = store.doc("accessPolicies/" + key);
      const current = await tx.get(ref);
      if ((current.get("version") ?? 0) !== input.version)
        throw failedPrecondition("Reload the current policy.");
      const live = assessment ? target : await tx.get(store.doc("publishedContent/" + id));
      value = {
        accessPolicy: input.policy,
        restricted: restricted(input.policy),
        version: input.version + 1,
      };
      tx.set(ref, value);
      if (live.exists)
        tx.update(live.ref, {
          accessPolicy: input.policy,
          restricted: value.restricted,
          offerVersion: input.version + 1,
        });
    }
    tx.create(store.collection("membershipHistory").doc(), {
      key,
      value,
      actorUid: uid,
      createdAt: now,
    });
    await auditInTx(tx, uid, "membership_" + input.kind + "_updated", uid, key);
    return { version: value.version };
  });
});

function history(d: FirebaseFirestore.QueryDocumentSnapshot) {
  return {
    profileId: d.get("profileId"),
    rewardId: d.get("rewardId"),
    spent: d.get("coinsSpent"),
    createdAt: isoOf(d.get("createdAt")),
    revoked: !!d.get("revokedAt") || d.get("status") === "revoked",
    expiresAt: isoOf(d.get("expiresAt")),
  };
}
async function plans() {
  const store = db();
  const [free, premium] = await store.getAll(
    store.doc("membershipPlans/free"),
    store.doc("membershipPlans/premium"),
  );
  return [free?.data() ?? initialPlans.free, premium?.data() ?? initialPlans.premium].map((p) =>
    planSchema.parse(p),
  );
}
export const membershipAdmin = onCall(options, async (request) => {
  await admin(request);
  const { id } = parseInput(z.object({ id: identifier.optional() }).strict(), request.data ?? {});
  const store = db();
  const [resources, assessments, subscriptions, grants, changes] = await Promise.all([
    id
      ? store.collection("contentRevisions").where("contentId", "==", id).limit(25).get()
      : store.collection("contentRevisions").orderBy("updatedAt", "desc").limit(100).get(),
    id
      ? store.collection("assessments").where(FieldPath.documentId(), "==", id).limit(1).get()
      : store.collection("assessments").limit(100).get(),
    store.collection("memberships").limit(50).get(),
    store.collection("entitlements").orderBy("createdAt", "desc").limit(50).get(),
    store.collection("membershipHistory").orderBy("createdAt", "desc").limit(50).get(),
  ]);
  const seen = new Set<string>();
  const rows = [
    ...resources.docs.filter((d) => isStudentResourceType(d.get("type"))),
    ...assessments.docs,
  ].flatMap((d) => {
    const kind = d.ref.parent.id === "assessments" ? "assessment" : "resource";
    const key = kind + ":" + (kind === "assessment" ? d.id : String(d.get("contentId")));
    if (seen.has(key) || d.get("status") === "archived") return [];
    seen.add(key);
    return [
      {
        key,
        id: d.id,
        kind,
        title: d.get("titleEn"),
        type: d.get("type") ?? kind,
        status: d.get("status"),
        bonusOnly: d.get("bonusOnly") === true,
        curriculumId: d.get("curriculumId"),
      },
    ];
  });
  const policies = rows.length
    ? await store.getAll(...rows.map((r) => store.doc("accessPolicies/" + r.key)))
    : [];
  return {
    plans: await plans(),
    badges: BADGE_DEFINITIONS,
    rows: rows.map((r, i) => ({
      ...r,
      version: policies[i]?.get("version") ?? 0,
      policy: policyOf(policies[i]?.get("accessPolicy")),
    })),
    memberships: subscriptions.docs.map((d) => ({
      profileId: d.id,
      status: membershipState(d.data(), d.id),
      expiresAt: isoOf(d.get("expiresAt")),
    })),
    grants: grants.docs.map(history),
    changes: changes.docs.map((d) => ({
      key: d.get("key"),
      value: d.get("value"),
      at: isoOf(d.get("createdAt")),
      actor: d.get("actorUid"),
    })),
  };
});

export const getMembership = onCall(options, async (request) => {
  const { learnerId } = parseInput(
    z.object({ learnerId: identifier.optional() }).strict(),
    request.data ?? {},
  );
  const learner = await resolveLearner(request, learnerId);
  const { curricula } = await loadEligibleCurricula(learner);
  const access = accessFor(learner);
  const store = db();
  const [resources, assessments, grants, state, m] = await Promise.all([
    store.collection("publishedContent").where("restricted", "==", true).limit(100).get(),
    store.collection("assessments").where("status", "==", "published").limit(200).get(),
    store.collection("entitlements").where("profileId", "==", learner.profileId).limit(100).get(),
    store.doc("learnerState/" + learner.profileId).get(),
    access.membership(),
  ]);
  const offers = assessments.docs.filter(d=>
    (d.get("bonusOnly")===true || restricted(policyOf(d.get("accessPolicy")))) &&
    curricula.some(c=>c.id===d.get("curriculumId") && academicMatch(learner,c.subjectIds,d.get("subjectId"),d.get("streamId"))) &&
    (!d.get("language") || languageAllowed(learner,d.get("language"))));
  const available=await deliverableAssessments(offers.map(d=>({id:d.id,data:d.data()})));
  const rows = [];
  for (const d of [...resources.docs, ...offers.filter(a=>available.has(a.id))]) {
    const assessment = d.ref.parent.id === "assessments";
    const curriculumId = String(d.get("curriculumId"));
    const scope = curricula.find((c) => c.id === curriculumId);
    const lang = d.get("language") ?? null;
    if (
      !scope ||
      !academicMatch(learner, scope.subjectIds, d.get("subjectId"), d.get("streamId")) ||
      ((!assessment || lang !== null) && !languageAllowed(learner, lang))
    )
      continue;
    const policy = policyOf(d.get("accessPolicy"));
    const target = {
      assessment,
      contentId: d.id,
      curriculumId,
      accessPolicy: policy,
      bonusOnly: d.get("bonusOnly") === true,
    };
    if (!restricted(policy) && !target.bonusOnly) continue;
    rows.push({
      version: d.get("offerVersion") ?? 0,
      id: d.id,
      assessment,
      title: d.get("titleEn"),
      titleHi: d.get("titleHi") ?? null,
      rewardId: rewardKey(target),
      policy,
      bonus: target.bonusOnly && !(await access.owns("bonus-practice-set")),
      locked: !(await access.allows(target)),
    });
  }
  return {
    status: m.status,
    expiresAt: m.expiresAt,
    balance: state.get("coinBalance") ?? 0,
    grants: grants.docs.map(history),
    rows,
    plans: (await plans())
      .filter(
        (p) =>
          p.status === "active" &&
          (!p.curriculumId || curricula.some((c) => c.id === p.curriculumId)),
      )
      .map(({ id, name, descriptionEn, descriptionHi, capabilitiesEn, capabilitiesHi }) => ({
        id,
        name,
        descriptionEn,
        descriptionHi,
        capabilitiesEn,
        capabilitiesHi,
      })),
  };
});
