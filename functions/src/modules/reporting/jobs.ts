import { randomUUID } from "node:crypto";
import { getAuth } from "firebase-admin/auth";
import { z } from "zod";
import { db } from "../accounts/provisioning";
import { permissionDenied } from "../../utils/errors";
import { collect } from "./analytics";
import { events, sync } from "./inbox";
import { digest, generate, localReports, preferences, policy } from "./reports";
import { due, local, range, type Prefs } from "./model";
import type { ResolvedLearner } from "../learning/learning";

export const mailTypes = [
  "welcome",
  "weekly",
  "monthly",
  "assessment",
  "account",
  "membership",
] as const;
type Kind = (typeof mailTypes)[number];
const bodies: Record<Kind, [string, string]> = {
  welcome: [
    "Welcome to GyaniChacha. Choose your study preferences.",
    "ज्ञानीचाचा में स्वागत है। अध्ययन की प्राथमिकताएँ चुनें।",
  ],
  weekly: ["Your weekly progress report is ready.", "आपकी साप्ताहिक रिपोर्ट तैयार है।"],
  monthly: ["Your monthly progress report is ready.", "आपकी मासिक रिपोर्ट तैयार है।"],
  assessment: ["You have an assessment reminder.", "आपके मूल्यांकन का अनुस्मारक है।"],
  account: ["Review an important account update.", "खाते की महत्वपूर्ण सूचना देखें।"],
  membership: ["Review your membership update.", "अपनी सदस्यता की सूचना देखें।"],
};
export function template(kind: Kind, locale: Prefs["locale"]) {
  const hi = locale === "hi",
    subject = hi ? "ज्ञानीचाचा से सूचना" : "GyaniChacha update";
  const body = bodies[kind][hi ? 1 : 0];
  const link =
    "/" + locale + "/" + (["weekly", "monthly"].includes(kind) ? "reports" : "notifications");
  const manage = "/" + locale + "/goals";
  return {
    subject,
    text: [subject, body, link, manage].join("\n"),
    html:
      "<p>" +
      subject +
      "</p><p>" +
      body +
      '</p><a href="' +
      link +
      '">' +
      (hi ? "साइन इन करें" : "Sign in") +
      '</a> · <a href="' +
      manage +
      '">' +
      (hi ? "प्राथमिकताएँ" : "Preferences") +
      "</a>",
  };
}
export interface EmailProvider {
  send(
    message: ReturnType<typeof template>,
    recipient: string,
    key: string,
  ): Promise<"simulated" | "disabled">;
}
export const mockEmail: EmailProvider = {
  async send(message, recipient, key) {
    if (!localReports()) return "disabled";
    if (
      !z.string().email().safeParse(recipient).success ||
      !recipient.endsWith("@example.test") ||
      !message.text ||
      !key
    )
      throw Error("invalid recipient");
    return "simulated";
  },
};
export async function execute(
  key: string,
  kind: string,
  dueAt: number,
  work: () => Promise<string>,
  now = Date.now(),
) {
  if (!localReports()) throw permissionDenied();
  const ref = db().doc("reportJobs/" + digest(key)),
    lease = randomUUID();
  const acquired = await db().runTransaction(async (tx) => {
    const row = (await tx.get(ref)).data();
    if (
      (row?.dueAt ?? dueAt) > now ||
      row?.leaseUntil > now ||
      ["complete", "failed"].includes(row?.state)
    )
      return false;
    if ((row?.tries ?? 0) >= 3) {
      tx.update(ref, { state: "failed", error: "lease expired" });
      return false;
    }
    tx.set(ref, {
      kind,
      dueAt: row?.dueAt ?? dueAt,
      tries: (row?.tries ?? 0) + 1,
      state: "running",
      lease,
      leaseUntil: now + 120000,
      updated: now,
    });
    return true;
  });
  if (!acquired) return "skipped";
  let result: string;
  try {
    result = await work();
  } catch {
    result = "retry";
  }
  return db().runTransaction(async (tx) => {
    const row = await tx.get(ref);
    if (row.get("lease") !== lease) return "superseded";
    const failed = result === "retry";
    const state = failed ? (row.get("tries") >= 3 ? "failed" : "waiting") : "complete";
    tx.update(ref, {
      state,
      result,
      error: failed ? "Processing failed" : null,
      leaseUntil: 0,
      updated: Date.now(),
      dueAt: failed ? now + 60000 * row.get("tries") : dueAt,
    });
    return state;
  });
}
export async function verifiedStudent(uid: string): Promise<ResolvedLearner | null> {
  const [user, profile] = await db().getAll(
    db().doc("users/" + uid),
    db().doc("studentProfiles/" + uid),
  );
  const p = profile?.data();
  if (
    !p ||
    user?.get("accountStatus") !== "active" ||
    user.get("role") !== "student" ||
    !user.get("adultConfirmed") ||
    user.get("accountKind") !== "adult-learner" ||
    !user.get("emailVerified") ||
    p.onboarding?.status !== "complete" ||
    !p.boardId ||
    !p.grade
  )
    return null;
  return {
    uid,
    profileId: uid,
    kind: "adult",
    profile: p,
    boardId: p.boardId,
    grade: p.grade,
    streamId: p.streamId ?? null,
    contentLanguages: p.preferredContentLanguages ?? [],
  };
}
async function email(uid: string, key: string, kind: Kind, now: number) {
  return execute("email:" + key, "email", now, async () => {
    const p = await preferences(uid),
      c = await policy();
    const category =
      kind === "assessment" ? "reminders" : kind === "membership" ? "membership" : "reports";
    if (
      !p.email ||
      ((kind === "weekly" || kind === "monthly") && (!c.reports || !c[kind] || !p[kind])) ||
      (kind === "assessment" && (!p.assessment || !due(p, now))) ||
      !p.categories.includes(category) ||
      !c.categories.includes(category) ||
      !(await verifiedStudent(uid))
    )
      return "disabled";
    const account = await getAuth().getUser(uid);
    if (!account.emailVerified || account.disabled || !account.email) throw Error();
    const state = await mockEmail.send(template(kind, p.locale), account.email, key);
    await db()
      .doc("reportMail/" + digest(key))
      .set({ kind, state, updated: Date.now() });
    return state;
  });
}
export async function runLocal(now = Date.now()) {
  if (!localReports()) throw permissionDenied();
  const c = await policy(),
    store = db();
  // Rotate bounded batches so a small test pool cannot starve later accounts.
  const cursor = store.doc("reportingSettings/jobCursor");
  const last = (await cursor.get()).get("after");
  const q = store.collection("learningPreferences").orderBy("__name__").limit(5);
  const profiles = await (last ? q.startAfter(last) : q).get();
  const states: string[] = [];
  for (const doc of profiles.docs) {
    const uid = doc.id,
      l = await verifiedStudent(uid);
    if (!l) continue;
    const p = await preferences(uid),
      today = local(now, p.zone).day;
    const data = await collect(l, p);
    for (const kind of ["weekly", "monthly"] as const) {
      if (!c.reports || !p[kind] || !c[kind]) continue;
      const key = [uid, kind, range({ period: kind }, today).to].join("|");
      states.push(
        await execute(key, kind, now, async () => {
          await generate(l, p, c, kind, { period: kind }, key, data);
          return "generated";
        }),
      );
    }
    const items = await events(l, p, c, data, now);
    states.push(
      await execute(
        uid + "|inbox|" + today + "|" + Number(items.some((e) => e.category === "reminders")),
        "inbox",
        now,
        async () => {
          await sync(uid, items);
          return "updated";
        },
      ),
    );
    if (p.email)
      for (const item of items
        .filter(
          (e) =>
            ["weekly", "monthly", "assessment"].includes(e.type) || e.category === "membership",
        )
        .slice(0, 6)) {
        if (item.type === "assessment" && (!due(p, now) || local(item.stamp, p.zone).day !== today))
          continue;
        const kind = item.category === "membership" ? "membership" : (item.type as Kind);
        if ((kind === "weekly" || kind === "monthly") && !p[kind]) continue;
        states.push(await email(uid, item.key, kind, now));
      }
  }
  await cursor.set({ after: profiles.size === 5 ? profiles.docs.at(-1)!.id : null });
  states.push(
    await execute("cleanup|" + Math.floor(now / 3600000), "cleanup", now, async () => {
      const batch = store.batch();
      const reports = await store
        .collection("progressReports")
        .where("created", "<=", now - 7 * 86400000)
        .orderBy("created")
        .limit(80)
        .get();
      for (const r of reports.docs)
        if (Math.min(r.get("expires"), r.get("created") + c.retention * 86400000) <= now)
          batch.delete(r.ref);
      const notices = await store
        .collection("notifications")
        .where("learning", "==", true)
        .where("createdAt", "<", new Date(now - c.noticeDays * 86400000))
        .limit(80)
        .get();
      for (const row of notices.docs) batch.delete(row.ref);
      await batch.commit();
      return "cleaned";
    }),
  );
  return states;
}
