import { createHash, randomBytes } from "node:crypto";
import { onCall, type CallableRequest } from "firebase-functions/v2/https";
import { z } from "zod";
import { isolatedDemo } from "../../config/isolated-demo";
import { db } from "../accounts/provisioning";
import { loadCmsCaller, auditInTx } from "../cms/shared";
import { computeEffectiveAccess } from "../accounts/state-machine";
import { resolveLearner, type ResolvedLearner } from "../learning/learning";
import { permissionDenied } from "../../utils/errors";
import { parseInput } from "../../utils/validation";
import { aggregate, collect, ms, type Data } from "./analytics";
import {
  prefsSchema,
  defaults,
  standard,
  policySchema,
  filter,
  id,
  type Filter,
  type Prefs,
  type Policy,
} from "./model";

export const options = { enforceAppCheck: false, cors: true };
export const localReports = () => process.env.REPORT_TEST_MODE === "isolated" && isolatedDemo();
export const digest = (v: string) => createHash("sha256").update(v).digest("hex");
export const settingsRef = () => db().doc("reportingSettings/global");
export const preferenceRef = (profile: string) => db().doc("learningPreferences/" + profile);
export async function policy() {
  return policySchema.parse((await settingsRef().get()).data() ?? standard);
}
export async function preferences(profile: string) {
  return prefsSchema.parse((await preferenceRef(profile).get()).data() ?? defaults);
}
type Learner = ResolvedLearner;
export async function guardian(profile: string, uid: string) {
  if (!localReports() || !uid) return false;
  const [u, p, c, link, account] = await db().getAll(
    db().doc("users/" + uid),
    db().doc("studentProfiles/" + profile),
    db().doc("consents/consent_" + profile),
    db().doc("parentLinks/" + uid + "_" + profile),
    db().doc("users/" + profile),
  );
  return (
    u?.get("role") === "parent" &&
    u.get("accountStatus") === "active" &&
    u.get("emailVerified") === true &&
    p?.get("guardianUid") === uid &&
    c?.get("subjectUid") === profile &&
    c.get("guardianUid") === uid &&
    c.get("consentType") === "platform_use" &&
    c.get("verificationMethod") === "synthetic_emulator_fixture" &&
    c.get("verificationReference") === "synthetic-emulator:" + profile &&
    (p.get("accountKind") === "guardian-managed-learner" ||
      (account?.get("role") === "student" &&
        account.get("adultConfirmed") === true &&
        account.get("accountStatus") === "active")) &&
    ms(c.get("grantedAt")) > 0 &&
    ms(c.get("grantedAt")) <= Date.now() &&
    ms(c.get("expiresAt")) > Date.now() &&
    !c.get("withdrawnAt") &&
    link?.get("permissions.viewProgress") === true &&
    link.get("studentUid") === profile &&
    link.get("relationship") === "guardian" &&
    link.get("consentId") === "consent_" + profile &&
    link.get("parentUid") === uid &&
    !link.get("revokedAt") &&
    computeEffectiveAccess({
      linkStatus: link.get("status"),
      profileStatus: p.get("status"),
      consentStatus: c.get("status"),
      consentExpiresAtMs: ms(c.get("expiresAt")),
      nowMs: Date.now(),
    })
  );
}
export async function authorized(req: CallableRequest, learnerId?: string) {
  const l = await resolveLearner(req, learnerId);
  if (l.kind === "guardian") {
    if (!(await guardian(l.profileId, l.uid))) throw permissionDenied();
  } else {
    const user = await db()
      .doc("users/" + l.uid)
      .get();
    if (user.get("accountKind") !== "adult-learner" || user.get("adultConfirmed") !== true)
      throw permissionDenied();
  }
  return l;
}
const learner = { learnerId: id.optional() };
const operations = z.discriminatedUnion("op", [
  z.object({ ...learner, op: z.literal("view"), filter, locale: z.enum(["en", "hi"]) }).strict(),
  z.object({ ...learner, op: z.literal("preferences"), save: prefsSchema.optional() }).strict(),
  z
    .object({
      ...learner,
      op: z.literal("generate"),
      kind: z.enum(["weekly", "monthly", "custom"]),
      filter,
      requestId: z.string().uuid(),
      locale: z.enum(["en", "hi"]),
    })
    .strict(),
  z
    .object({
      ...learner,
      op: z.literal("history"),
      page: z.number().int().min(0).max(19).optional(),
    })
    .strict(),
  z.object({ ...learner, op: z.enum(["read", "delete", "share", "revoke"]), report: id }).strict(),
  z
    .object({ op: z.literal("redeem"), report: id, token: z.string().regex(/^[a-f0-9]{64}$/) })
    .strict(),
]);
export function enabled(c: Policy, kind: string) {
  return c.reports && (kind === "weekly" ? c.weekly : kind === "monthly" ? c.monthly : true);
}
type Snapshot = ReturnType<typeof aggregate>;
function project(s: Snapshot, d: Data, links: boolean) {
  const { suggestions, ...summary } = s;
  return {
    ...summary,
    evidence: undefined,
    suggestions: suggestions.flatMap((item) => {
      const valid = d.resources.some(
        (r) =>
          r.id === item.source &&
          String(r.revisionId ?? "") === item.revision &&
          !r.type === item.exam,
      );
      return valid
        ? [
            {
              reason: item.reason,
              title: item.title,
              missed: item.missed,
              sample: item.sample,
              href: links
                ? (item.exam ? "/assessments/" : "/learn/") + encodeURIComponent(item.source)
                : null,
            },
          ]
        : [];
    }),
  };
}
export async function generate(
  l: Learner,
  p: Prefs,
  c: Policy,
  kind: string,
  f: Filter,
  key: string,
  data?: Data,
) {
  if (!enabled(c, kind)) throw permissionDenied();
  const ref = db().doc("progressReports/" + digest(l.profileId + "|" + kind + "|" + key));
  if ((await ref.get()).exists) return ref.id;
  const snapshot = aggregate(
    data ?? (await collect(l, p)),
    kind === "custom" ? f : { period: kind === "weekly" ? "weekly" : "monthly" },
    c,
  );
  const created = Date.now();
  await db().runTransaction(async (tx) => {
    if ((await tx.get(ref)).exists) return;
    tx.create(ref, {
      profileId: l.profileId,
      kind,
      created,
      expires: created + c.retention * 86400000,
      template: c.template,
      locale: p.locale,
      snapshot,
      share: null,
      deleted: false,
    });
  });
  return ref.id;
}
export function alive(row: FirebaseFirestore.DocumentData, c: Policy) {
  return (
    !row.deleted &&
    enabled(c, row.kind) &&
    Math.min(row.expires, row.created + c.retention * 86400000) > Date.now()
  );
}
export async function history(profile: string, c: Policy) {
  if (!c.reports) return [];
  const rows = await db()
    .collection("progressReports")
    .where("profileId", "==", profile)
    .select("kind", "created", "expires", "deleted", "share.expires", "snapshot.period")
    .orderBy("created", "desc")
    .limit(100)
    .get();
  return rows.docs
    .filter((r) => alive(r.data(), c))
    .map((r) => ({
      id: r.id,
      kind: r.get("kind"),
      created: r.get("created"),
      shared: r.get("share.expires") > Date.now(),
      period: r.get("snapshot.period"),
    }));
}
export const studentInsights = onCall(options, async (req) => {
  const input = parseInput(operations, req.data);
  const c = await policy();
  let profile = "learnerId" in input ? input.learnerId : undefined;
  if (input.op === "redeem") {
    const caller = await loadCmsCaller(req);
    if (!localReports() || caller.role !== "parent") throw permissionDenied();
    const doc = await db()
      .doc("progressReports/" + input.report)
      .get();
    if (
      !doc.exists ||
      doc.get("share.uid") !== caller.uid ||
      doc.get("share.hash") !== digest(input.token) ||
      doc.get("share.expires") <= Date.now()
    )
      throw permissionDenied();
    profile = doc.get("profileId");
  }
  const l = await authorized(req, profile);
  const owner = l.kind === "adult";
  if (!owner && input.op !== "redeem" && l.profile.accountKind !== "guardian-managed-learner")
    throw permissionDenied();
  const p = await preferences(l.profileId);
  if (input.op === "preferences") {
    if (input.save && !owner) throw permissionDenied();
    if (input.save) await preferenceRef(l.profileId).set(input.save);
    return {
      prefs: input.save ?? p,
      policy: c,
      recipient: await guardian(l.profileId, String(l.profile.guardianUid ?? "")),
      local: localReports(),
    };
  }
  if (input.op === "view") {
    const data = await collect(l, { ...p, locale: input.locale });
    const s = aggregate(data, input.filter, c);
    const menu = (field: string, map: Map<string, FirebaseFirestore.DocumentData>) =>
      [...new Set<string>(data.resources.map((r) => r[field]).filter(Boolean))].map((key) => ({
        id: key,
        name: data.name(map.get(key)),
      }));
    return {
      ...project(s, data, owner),
      prefs: p,
      menu: {
        subjects: menu("subjectId", data.subjects),
        chapters: menu("chapterId", data.chapters),
        topics: menu("topicId", data.topics),
      },
    };
  }
  if (input.op === "history") {
    const all = await history(l.profileId, c),
      start = 5 * (input.page ?? 0);
    return {
      items: all.slice(start, start + 5),
      more: all.length > start + 5,
      available: c.reports,
      weekly: c.weekly,
      monthly: c.monthly,
      recipient: owner && (await guardian(l.profileId, String(l.profile.guardianUid ?? ""))),
    };
  }
  if (input.op === "generate") {
    const report = await generate(
      l,
      { ...p, locale: input.locale },
      c,
      input.kind,
      input.filter,
      input.requestId,
    );
    return { report };
  }
  const ref = db().doc("progressReports/" + input.report);
  if (input.op === "read" || input.op === "redeem") {
    const data = await collect(l, p, "links");
    const doc = await ref.get(),
      r = doc.data();
    if (
      !r ||
      !alive(r, c) ||
      r.profileId !== l.profileId ||
      r.snapshot.context.board !== l.boardId ||
      r.snapshot.context.grade !== l.grade ||
      r.snapshot.context.stream !== l.streamId
    )
      throw permissionDenied();
    if (!owner && !(await guardian(l.profileId, l.uid))) throw permissionDenied();
    if (
      input.op === "redeem" &&
      (!r.share ||
        r.share.uid !== l.uid ||
        r.share.hash !== digest(input.token) ||
        !(r.share.expires > Date.now()))
    )
      throw permissionDenied();
    return {
      kind: r.kind,
      created: r.created,
      template: r.template,
      locale: r.locale,
      summary: project(r.snapshot, data, false),
    };
  }
  const recipient = String(l.profile.guardianUid ?? "");
  if (!owner || (input.op === "share" && !(await guardian(l.profileId, recipient))))
    throw permissionDenied();
  const token = randomBytes(32).toString("hex");
  await db().runTransaction(async (tx) => {
    const r = (await tx.get(ref)).data();
    if (!r || r.profileId !== l.profileId || r.deleted || (input.op === "share" && !alive(r, c)))
      throw permissionDenied();
    if (input.op === "delete") tx.delete(ref);
    else
      tx.update(ref, {
        share:
          input.op === "share"
            ? {
                uid: recipient,
                hash: digest(token),
                expires: Math.min(r.expires, Date.now() + 86400000),
              }
            : null,
      });
    await auditInTx(tx, l.uid, "report_" + input.op, l.profileId, "report:" + ref.id);
  });
  return input.op === "share" ? { token } : { ok: true };
});
