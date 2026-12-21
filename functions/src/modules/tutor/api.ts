import { onCall, HttpsError } from "firebase-functions/v2/https";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { db } from "../accounts/provisioning";
import { loadCmsCaller, isSuperAdmin } from "../cms/shared";
import { permissionDenied } from "../../utils/errors";
import { parseInput } from "../../utils/validation";
import { resolveLearner } from "../learning/learning";
import { identifier } from "../learning/access";
import { checkAccount, paused, sources, grounding } from "./context";
import {
  language,
  mode,
  modes,
  localTutor,
  mockTutor,
  respond,
  safe,
  instructions,
  type Reply,
} from "./provider";

const options = { enforceAppCheck: false, cors: true };
const limit = z.number().int().min(0).max(100);
const settings = z
  .object({
    enabled: z.boolean(),
    free: limit,
    premium: limit,
    days: z.number().int().min(1).max(30),
    length: z.number().int().min(40).max(600),
    modes: z.array(mode).min(1).max(7),
  })
  .strict();
const defaults = { enabled: false, free: 0, premium: 0, days: 7, length: 400, modes: [...modes] };
const config = () => db().doc("tutorSettings/global");
const day = () => new Date().toISOString().slice(0, 10);
const totals = (date: string) => db().doc("tutorDaily/" + date);
const adminInput = z.union([z.object({}).strict(), z.object({ save: settings }).strict()]);
export const tutorAdmin = onCall(options, async (req) => {
  const caller = await loadCmsCaller(req);
  if (!isSuperAdmin(caller)) throw permissionDenied();
  const data = parseInput(adminInput, req.data);
  const local = localTutor();
  if ("save" in data) {
    if (!local) throw permissionDenied();
    await config().set({
      ...data.save,
      updatedBy: caller.uid,
      updatedAt: FieldValue.serverTimestamp(),
    });
  }
  const [s, d] = await db().getAll(config(), totals(day()));
  return {
    local,
    settings: local ? { ...defaults, ...settings.strip().parse(s?.data() ?? defaults) } : defaults,
    requests: d?.get("requests") ?? 0,
    errors: d?.get("errors") ?? 0,
  };
});
const uuid = z.string().uuid();
const turn = z
  .object({ requestId: uuid, question: z.string().trim().min(1).max(600), mode, language })
  .strict();
type Turn = z.infer<typeof turn>;
type Thread = { id: string; source: string; revision: string; started: number; turns: Turn[] };
const input = z.discriminatedUnion("op", [
  z
    .object({
      op: z.literal("home"),
      page: z.number().int().min(0).max(2).optional(),
      source: identifier.optional(),
    })
    .strict(),
  z.object({ op: z.literal("read"), id: uuid }).strict(),
  z.object({ op: z.literal("delete"), id: uuid }).strict(),
  z
    .object({
      op: z.literal("send"),
      source: identifier,
      revision: identifier,
      id: uuid.optional(),
      turn,
    })
    .strict(),
]);
export const studentTutor = onCall(options, async (req) => {
  const l = await resolveLearner(req);
  const data = parseInput(input, req.data);
  if (!localTutor()) {
    if (data.op === "home") return { state: "offline" };
    throw permissionDenied();
  }
  const date = day(),
    store = db(),
    ref = store.doc("tutorHistory/" + l.uid),
    counter = store.doc("tutorUsage/" + l.uid);
  return store.runTransaction(async (tx) => {
    await checkAccount(tx, l);
    const [cfg, history, usage] = await tx.getAll(config(), ref, counter);
    const policy = settings.strip().parse(cfg?.data() ?? defaults);
    const now = Date.now();
    const all: Thread[] = history?.get("threads") ?? [];
    const threads = all.filter((t) => t.started > now - policy.days * 86400000);
    const id = "id" in data ? data.id : undefined;
    let thread = threads.find((t) => t.id === id);
    if (data.op === "delete") {
      if (!all.some((t) => t.id === id)) throw permissionDenied();
      tx.set(ref, { threads: threads.filter((t) => t.id !== id) });
      return { state: "deleted" };
    }
    if (!policy.enabled || (await paused(tx, l))) {
      if (data.op === "home") return { state: policy.enabled ? "paused" : "offline" };
      throw permissionDenied();
    }
    const ids: string[] = usage?.get("date") === date ? (usage.get("ids") ?? []) : [];
    if (data.op === "home") {
      const page = data.page ?? 0;
      const choices = await sources(tx, l);
      if (data.source && !choices.some((c) => c.id === data.source))
        choices.unshift(...(await sources(tx, l, data.source)));
      if (threads.length !== all.length) tx.set(ref, { threads });
      return {
        state: "ready",
        choices,
        board: l.boardId,
        grade: l.grade,
        stream: l.streamId,
        preferred: l.contentLanguages,
        used: ids.length,
        length: policy.length,
        modes: policy.modes,
        days: policy.days,
        history: threads
          .slice(page * 4, page * 4 + 4)
          .map((t) => ({ id: t.id, started: t.started, mode: t.turns[0]!.mode })),
        more: threads.length > (page + 1) * 4,
      };
    }
    if (id && !thread) throw permissionDenied();
    if (data.op === "send") {
      const t = data.turn;
      if (!safe(t.question) || t.question.length > policy.length || !policy.modes.includes(t.mode))
        throw new HttpsError("invalid-argument", "Check your educational question.");
      const replay = threads.find((r) => r.turns.some((q) => q.requestId === t.requestId));
      if (replay) {
        if (
          (id && replay.id !== id) ||
          JSON.stringify(turn.parse(replay.turns.find((q) => q.requestId === t.requestId))) !==
            JSON.stringify(t)
        )
          throw permissionDenied();
        thread = replay;
      } else if (ids.includes(t.requestId)) throw permissionDenied();
      thread ??= {
        id: t.requestId,
        source: data.source,
        revision: data.revision,
        started: now,
        turns: [],
      };
      if (thread.source !== data.source || thread.revision !== data.revision)
        throw permissionDenied();
    }
    if (!thread) throw permissionDenied();
    const [s] = await sources(tx, l, thread.source);
    if (!s || s.revision !== thread.revision) throw permissionDenied();
    const { context, references, premium } = await grounding(tx, l, s);
    const allowance = premium ? policy.premium : policy.free;
    const fresh =
      data.op === "send" && !thread.turns.some((q) => q.requestId === data.turn.requestId);
    if (data.op === "send" && fresh) {
      if (ids.length >= allowance)
        throw new HttpsError("resource-exhausted", "Daily tutor allowance reached.");
      thread.turns = [...thread.turns.slice(-5), data.turn];
    }
    // Pure, local rendering only. No external side effects inside retryable transactions.
    const replies: Reply[] = [];
    try {
      for (const q of thread.turns)
        replies.push(
          await respond(mockTutor(), {
            instructions,
            context,
            references,
            question: q.question,
            language: q.language,
            mode: q.mode,
          }),
        );
    } catch {
      tx.set(totals(date), { errors: FieldValue.increment(1) }, { merge: true });
      return { state: "error" };
    }
    if (data.op === "send" && fresh) {
      tx.set(ref, {
        threads: [thread, ...threads.filter((t) => t.id !== thread!.id)].slice(0, 12),
      });
      tx.set(counter, { date, ids: [...ids, data.turn.requestId] });
      const usage = replies.at(-1)?.usage;
      tx.set(
        totals(date),
        {
          requests: FieldValue.increment(1),
          inputTokens: FieldValue.increment(usage?.input ?? 0),
          outputTokens: FieldValue.increment(usage?.output ?? 0),
        },
        { merge: true },
      );
    }
    return {
      state: "ok",
      id: thread.id,
      source: s,
      allowance,
      used: ids.length + Number(fresh),
      context,
      recommendation:
        context.progress === "in_progress"
          ? "resume"
          : context.releasedPercent !== null && context.releasedPercent < 50
            ? "review"
            : s.type === "note"
              ? "note"
              : null,
      messages: thread.turns.map((q, i) => ({ question: q.question, ...replies[i] })),
    };
  });
});
