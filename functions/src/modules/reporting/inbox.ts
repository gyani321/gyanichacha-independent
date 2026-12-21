import { onCall } from "firebase-functions/v2/https";
import { Timestamp } from "firebase-admin/firestore";
import { z } from "zod";
import { db } from "../accounts/provisioning";
import { permissionDenied } from "../../utils/errors";
import { parseInput } from "../../utils/validation";
import { options, authorized, preferences, policy, history, digest, localReports } from "./reports";
import { collect, ms, type Data } from "./analytics";
import { categories, due, local, type Prefs, type Policy } from "./model";
import type { ResolvedLearner } from "../learning/learning";

export type Event = {
  key: string;
  category: Prefs["categories"][number];
  type: string;
  title: string;
  href: string;
  stamp: number;
};
export async function events(l: ResolvedLearner, p: Prefs, c: Policy, d: Data, now = Date.now()) {
  const out: Event[] = [];
  const add = (
    category: Event["category"],
    type: string,
    key: string,
    stamp: number,
    href: string,
    title = "",
  ) => {
    if (
      p.categories.includes(category) &&
      c.categories.includes(category) &&
      stamp > now - c.noticeDays * 86400000 &&
      stamp <= now
    )
      out.push({
        category,
        type,
        key: digest([l.uid, category, type, key].join("|")),
        title,
        stamp,
        href,
      });
  };
  const day = local(now, p.zone).day;
  const exam = d.resources.find((r) => !r.type);
  for (const r of d.resources) {
    const href = (r.type ? "/learn/" : "/assessments/") + encodeURIComponent(r.id);
    add(
      r.type ? "materials" : "assessments",
      r.type ? "material" : "available",
      r.id + "|" + r.revisionId,
      ms(r.publishedAt),
      href,
      r.title,
    );
  }
  for (const g of d.grades) {
    if (
      g.status === "in_progress" ||
      !d.resources.some(
        (r) =>
          !r.type && r.id === g.assessmentId && String(r.revisionId ?? r.id + "-r1") === g.revision,
      )
    )
      continue;
    add("assessments", "submitted", g.id, g.stamp, "/assessments");
    if (g.status === "pending_manual" || g.score !== null)
      add("assessments", g.score === null ? "pending" : "result", g.id, g.stamp, "/performance");
  }
  for (const badge of d.badges)
    if (!badge.revokedAt)
      add(
        "rewards",
        "achievement",
        badge.id,
        ms(badge.earnedAt),
        "/assessments#assess-badges-title",
      );
  for (const r of await history(l.profileId, c))
    add("reports", r.kind, r.id, r.created, "/reports");
  const member = await db()
    .doc("memberships/" + l.profileId)
    .get();
  if (["active", "expired", "cancelled"].includes(d.member.status))
    add(
      "membership",
      d.member.status,
      String(ms(member.get("startsAt"))),
      ms(
        d.member.status === "expired"
          ? member.get("expiresAt")
          : (member.get("updatedAt") ?? member.get("startsAt")),
      ),
      "/membership",
    );
  if (due(p, now)) {
    add("reminders", "study", day, now, "/goals");
    if (p.assessment && exam) add("reminders", "assessment", day, now, "/assessments");
  }
  if (localReports()) {
    const notices = await db()
      .collection("reportAnnouncements")
      .orderBy("created", "desc")
      .limit(15)
      .get();
    for (const row of notices.docs)
      if (
        row.get("board") === l.boardId &&
        row.get("grade") === l.grade &&
        row.get("expires") > now
      )
        add(
          "announcements",
          "announcement",
          row.id,
          row.get("created"),
          "/dashboard",
          row.get(p.locale),
        );
  }
  // Retain generic reminders across days without replaying titles or arbitrary paths.
  if (
    p.reminders !== "off" &&
    p.categories.includes("reminders") &&
    c.categories.includes("reminders")
  ) {
    const past = await db()
      .collection("notifications")
      .where("uid", "==", l.uid)
      .where("category", "==", "reminders")
      .orderBy("createdAt", "desc")
      .limit(20)
      .get();
    for (const row of past.docs) {
      const stamp = ms(row.get("createdAt")),
        type = row.get("type");
      if (
        !row.get("learning") ||
        row.get("dismissed") ||
        stamp <= now - c.noticeDays * 86400000 ||
        out.some((e) => e.key === row.id)
      )
        continue;
      if (type === "study" || (type === "assessment" && exam && p.assessment)) {
        out.push({
          category: "reminders",
          type,
          stamp,
          key: row.id,
          href: type === "study" ? "/goals" : "/assessments",
          title: "",
        });
      }
    }
  }
  return out.sort((a, b) => b.stamp - a.stamp || a.key.localeCompare(b.key)).slice(0, 80);
}
export async function sync(uid: string, items: Event[]) {
  const store = db();
  if (!items.length) return [];
  return store.runTransaction(async (tx) => {
    const docs = await tx.getAll(...items.map((e) => store.doc("notifications/" + e.key)));
    return items.flatMap((e, i) => {
      const row = docs[i]!;
      if (!row.exists)
        tx.create(row.ref, {
          uid,
          type: e.type,
          category: e.category,
          learning: true,
          read: false,
          createdAt: Timestamp.fromMillis(e.stamp),
        });
      if (row.exists && (row.get("uid") !== uid || row.get("dismissed"))) return [];
      return [{ ...e, stamp: ms(row.get("createdAt")) || e.stamp, read: row.get("read") === true }];
    });
  });
}
const schema = z
  .object({
    action: z.enum(["list", "read", "unread", "dismiss", "all", "open"]),
    key: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional(),
    category: z.enum(categories).optional(),
    page: z.number().int().min(0).max(15).default(0),
  })
  .strict();
export const learningInbox = onCall(options, async (req) => {
  const input = parseInput(schema, req.data);
  const l = await authorized(req);
  const p = await preferences(l.profileId),
    c = await policy();
  const items = await sync(l.uid, await events(l, p, c, await collect(l, p, "inbox")));
  if (input.action !== "list") {
    const targets =
      input.action === "all"
        ? items.filter((e) => !e.read)
        : items.filter((e) => e.key === input.key);
    if (input.action !== "all" && !targets.length) throw permissionDenied();
    const batch = db().batch();
    for (const e of targets) {
      batch.update(
        db().doc("notifications/" + e.key),
        input.action === "dismiss" ? { dismissed: true } : { read: input.action !== "unread" },
      );
      e.read = input.action !== "unread";
    }
    if (targets.length) await batch.commit();
    if (input.action === "open") return { href: targets[0]!.href };
  }
  const active = items.filter((e) => input.action !== "dismiss" || e.key !== input.key);
  const subset = active.filter((e) => !input.category || input.category === e.category);
  const start = input.page * 5;
  return {
    unread: active.filter((e) => !e.read).length,
    more: subset.length > start + 5,
    items: subset.slice(start, start + 5).map((e) => ({ ...e, href: undefined })),
  };
});
