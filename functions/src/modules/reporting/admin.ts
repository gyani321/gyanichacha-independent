import { onCall } from "firebase-functions/v2/https";
import { z } from "zod";
import { db } from "../accounts/provisioning";
import { auditInTx, isSuperAdmin, loadCmsCaller } from "../cms/shared";
import { permissionDenied } from "../../utils/errors";
import { parseInput } from "../../utils/validation";
import { options, localReports, policy, settingsRef, digest } from "./reports";
import { aggregate, collect } from "./analytics";
import { defaults, filter, id, policySchema, mean } from "./model";
import { mailTypes, runLocal, template, verifiedStudent } from "./jobs";

const copy = z
  .string()
  .trim()
  .min(4)
  .max(240)
  .regex(/^[^<>@:/]+$/);
const schema = z.discriminatedUnion("op", [
  z
    .object({
      op: z.literal("summary"),
      filter,
      board: id.optional(),
      grade: z.number().int().min(1).max(12).optional(),
      stream: id.optional(),
      status: z.enum(["active", "suspended", "deletion_pending", "deleted"]).optional(),
    })
    .strict(),
  z.object({ op: z.literal("settings"), save: policySchema }).strict(),
  z.object({ op: z.literal("run"), confirm: z.literal(true) }).strict(),
  z
    .object({
      op: z.literal("announce"),
      confirm: z.literal(true),
      board: id,
      grade: z.number().int().min(1).max(12),
      en: copy,
      hi: copy,
      requestId: z.string().uuid(),
    })
    .strict(),
]);
export const reportingAdmin = onCall(options, async (req) => {
  const caller = await loadCmsCaller(req);
  if (!isSuperAdmin(caller)) throw permissionDenied();
  const input = parseInput(schema, req.data),
    store = db(),
    local = localReports();
  if (input.op !== "summary") {
    if (!local) throw permissionDenied();
    await store.runTransaction(async (tx) => {
      if (input.op === "settings") tx.set(settingsRef(), input.save);
      if (input.op === "announce") {
        const board = await tx.get(store.doc("boards/" + input.board));
        if (!["published", "active"].includes(board.get("status"))) throw permissionDenied();
        const ref = store.doc("reportAnnouncements/" + digest(caller.uid + input.requestId));
        if ((await tx.get(ref)).exists) return;
        tx.create(ref, {
          board: input.board,
          grade: input.grade,
          en: input.en,
          hi: input.hi,
          created: Date.now(),
          expires: Date.now() + 7 * 86400000,
        });
      }
      await auditInTx(tx, caller.uid, "reporting_" + input.op, caller.uid, "isolated_reporting");
    });
    return { states: input.op === "run" ? await runLocal() : [] };
  }
  const c = await policy();
  const count = async (q: FirebaseFirestore.Query) => (await q.count().get()).data().count;
  const users = store.collection("users");
  const [accounts, active, published, moderation, reports, notifications, mail, jobs] =
    await Promise.all([
      count(users),
      count(users.where("accountStatus", "==", "active")),
      count(store.collection("publishedContent")),
      count(store.collection("contentReports")),
      count(store.collection("progressReports")),
      count(store.collection("notifications").where("learning", "==", true)),
      count(store.collection("reportMail")),
      store.collection("reportJobs").orderBy("updated", "desc").limit(15).get(),
    ]);
  let query: FirebaseFirestore.Query = store.collection("studentProfiles");
  if (input.board) query = query.where("boardId", "==", input.board);
  if (input.grade) query = query.where("grade", "==", input.grade);
  if (input.stream) query = query.where("streamId", "==", input.stream);
  const [profiles,matchingProfiles]=await Promise.all([query.select().limit(20).get(),count(query)]);
  const accountsByProfile=profiles.empty?[]:await store.getAll(...profiles.docs.map(p=>users.doc(p.id)),{fieldMask:["role","accountStatus"]});
  const rows: ReturnType<typeof aggregate>[] = [];
  const engaged = new Map<string, number>();
  let eligible = 0,
    premium = 0,
    premiumUse = 0,
    answers = 0,
    correct = 0;
  for (const u of accountsByProfile) {
    if (
      !u.exists ||
      u.get("role") !== "student" ||
      (input.status && u.get("accountStatus") !== input.status)
    )
      continue;
    eligible++;
    if (rows.length >= 3) continue;
    const l = await verifiedStudent(u.id);
    if (!l) continue;
    const data = await collect(l, defaults),
      s = aggregate(data, input.filter, c);
    rows.push(s);
    if (data.member.status === "active") premium++;
    for (const r of data.resources)
      if (
        r.type &&
        r.accessPolicy?.premium &&
        (!input.filter.subject || r.subjectId === input.filter.subject) &&
        data.work.some((w) => w.contentId === r.id && w.publishedRevisionId === r.revisionId)
      )
        premiumUse++;
    for (const a of s.areas) {
      answers += a.n;
      correct += Math.round(((a.accuracy ?? 0) * a.n) / 100);
    }
    for (const sub of s.performance) engaged.set(sub.name, (engaged.get(sub.name) ?? 0) + sub.done);
  }
  const sum = (fn: (r: (typeof rows)[number]) => number) => rows.reduce((n, r) => n + fn(r), 0);
  const graded = sum((r) => r.summary.graded);
  return {
    local,
    policy: c,
    accounts,
    active,
    published,
    moderation,
    reports,
    notifications,
    mail,
    matchingProfiles, eligible,
    sampled: rows.length,
    period: rows[0]?.period ?? null,
    partial: rows.some((r) => r.partial),
    learnersActive: rows.filter((r) => r.summary.days > 0).length,
    participants: rows.filter((r) => r.summary.attempts > 0).length,
    coverage: sum((r) => r.coverage),
    available: sum((r) => r.total),
    premium,
    premiumUse,
    seconds: sum((r) => r.summary.seconds ?? 0) || null,
    days: sum((r) => r.summary.days),
    lessons: sum((r) => r.summary.lessons),
    attempts: sum((r) => r.summary.attempts),
    submitted: sum((r) => r.summary.submitted),
    graded,
    answers,
    accuracy: answers ? mean([(correct * 100) / answers]) : null,
    subjects: Array.from(engaged, ([name, done]) => ({ name, done })),
    jobs: jobs.docs.map((r) => ({
      kind: r.get("kind"),
      state: r.get("state"),
      error: r.get("error") ?? null,
      tries: r.get("tries"),
      dueAt: r.get("dueAt"),
    })),
    previews: mailTypes.map((kind) => ({
      kind,
      en: template(kind, "en").text,
      hi: template(kind, "hi").text,
    })),
  };
});
