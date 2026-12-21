import { db } from "../accounts/provisioning";
import { permissionDenied } from "../../utils/errors";
import { languageAllowed, type ResolvedLearner } from "../learning/learning";
import { accessFor, academicMatch } from "../learning/access";
import { safe, type Context } from "./provider";

type Tx = FirebaseFirestore.Transaction;
const types = ["lesson", "note", "resource"];
const label = (value: unknown) =>
  typeof value === "string" && safe(value) ? value.slice(0, 240) : "";
const live = (s: FirebaseFirestore.DocumentSnapshot) =>
  s.exists && ["active", "published"].includes(s.get("status")) && !s.get("hold");

export async function checkAccount(tx: Tx, l: ResolvedLearner) {
  const [u, p] = await tx.getAll(db().doc("users/" + l.uid), db().doc("studentProfiles/" + l.uid));
  if (
    l.kind !== "adult" ||
    l.uid !== l.profileId ||
    u?.get("adultConfirmed") !== true ||
    u.get("accountKind") !== "adult-learner" ||
    u.get("role") !== "student" ||
    u.get("accountStatus") !== "active" ||
    p?.get("onboarding.status") !== "complete" ||
    p.get("boardId") !== l.boardId ||
    p.get("grade") !== l.grade ||
    (p.get("streamId") ?? null) !== l.streamId ||
    JSON.stringify(p.get("preferredContentLanguages") ?? []) !== JSON.stringify(l.contentLanguages)
  )
    throw permissionDenied();
}
export async function paused(tx: Tx, l: ResolvedLearner) {
  return !(
    await tx.get(
      db()
        .collection("assessmentAttempts")
        .where("profileId", "==", l.uid)
        .where("status", "==", "in_progress")
        .select()
        .limit(1),
    )
  ).empty;
}

async function releasedScore(
  tx: Tx,
  l: ResolvedLearner,
  curriculumId: string,
  topicId: string,
  subjectId: string,
  access: ReturnType<typeof accessFor>,
) {
  const attempts = await tx.get(
    db()
      .collection("assessmentAttempts")
      .where("profileId", "==", l.uid)
      .where("status", "==", "graded")
      .select("assessmentId", "assessmentRevisionId", "grading.percent")
      .limit(5),
  );
  for (const row of attempts.docs) {
    const id = row.get("assessmentId"),
      score = row.get("grading.percent");
    if (!id || typeof score !== "number") continue;
    const [a] = await tx.getAll(db().doc("assessments/" + id), {
      fieldMask: [
        "status",
        "hold",
        "resultsMode",
        "curriculumId",
        "revisionId",
        "topicId",
        "accessPolicy",
        "bonusOnly",
        "language",
        "streamId",
        "subjectId",
      ],
    });
    if (
      a &&
      live(a) &&
      a.get("status") === "published" &&
      a.get("curriculumId") === curriculumId &&
      a.get("topicId") === topicId &&
      (!a.get("subjectId") || a.get("subjectId") === subjectId) &&
      a.get("revisionId") &&
      a.get("revisionId") === row.get("assessmentRevisionId") &&
      ["full", "score_only"].includes(a.get("resultsMode")) &&
      (!a.get("language") || languageAllowed(l, a.get("language"))) &&
      (!a.get("streamId") || a.get("streamId") === l.streamId) &&
      (await access.allows({
        contentId: id,
        curriculumId,
        assessment: true,
        accessPolicy: a.get("accessPolicy"),
        bonusOnly: a.get("bonusOnly") === true,
      }))
    )
      return score;
  }
  return null;
}

// Only publication metadata enters discovery. Body reads require a matching, current header.
export async function sources(tx: Tx, l: ResolvedLearner, selected?: string) {
  const store = db(),
    access = accessFor(l, tx);
  const choices = [];
  const curricula = await tx.get(
    store
      .collection("curricula")
      .where("boardId", "==", l.boardId)
      .where("grade", "==", l.grade)
      .limit(12),
  );
  for (const c of curricula.docs) {
    if (!live(c) || !academicMatch(l, [], null, c.get("streamId"))) continue;
    const rows = selected
      ? [await tx.get(store.doc("publishedContent/" + selected))]
      : (
          await tx.get(
            store
              .collection("publishedContent")
              .where("curriculumId", "==", c.id)
              .where("type", "in", types)
              .limit(16),
          )
        ).docs;
    for (const row of rows) {
      const d = row.data();
      if (
        !d ||
        d.contentId !== row.id ||
        d.curriculumId !== c.id ||
        !types.includes(d.type) ||
        !d.topicId ||
        !d.chapterId ||
        !d.revisionId ||
        !languageAllowed(l, d.language) ||
        d.hold ||
        (d.restricted && !d.accessPolicy) ||
        !(await access.allows({
          contentId: row.id,
          curriculumId: c.id,
          accessPolicy: d.accessPolicy,
        }))
      )
        continue;
      const [control, ch, t] = await tx.getAll(
        store.doc("contentControls/" + row.id),
        store.doc("chapters/" + d.chapterId),
        store.doc("topics/" + d.topicId),
      );
      if (
        control?.get("hold") ||
        !ch ||
        !t ||
        !live(ch) ||
        !live(t) ||
        ch.get("curriculumId") !== c.id ||
        t.get("chapterId") !== ch.id ||
        t.get("curriculumId") !== c.id
      )
        continue;
      const ids: string[] = c.get("subjectIds") ?? [];
      const sid = ch.get("subjectId") ?? (ids.length === 1 ? ids[0] : null);
      if (
        !sid ||
        !ids.includes(sid) ||
        (d.subjectId && d.subjectId !== sid) ||
        !academicMatch(l, ids, sid, d.streamId)
      )
        continue;
      const sub = await tx.get(store.doc("subjects/" + sid));
      if (!live(sub)) continue;
      const ref = store.doc("contentRevisions/" + d.revisionId);
      const [header] = await tx.getAll(ref, {
        fieldMask: [
          "status",
          "contentId",
          "type",
          "curriculumId",
          "chapterId",
          "topicId",
          "language",
          "hold",
        ],
      });
      if (
        !header ||
        header.get("status") !== "published" ||
        header.get("hold") ||
        ["contentId", "type", "curriculumId", "chapterId", "topicId", "language"].some(
          (k) => header.get(k) !== d[k],
        )
      )
        continue;
      const title = label(d.titleEn) || label(d.titleHi);
      const subject = label(sub.get("nameEn")) || label(sub.get("nameHi"));
      const topic = label(t.get("titleEn")) || label(t.get("titleHi"));
      const chapter = label(ch.get("titleEn")) || label(ch.get("titleHi"));
      if (!title || !subject || !topic || !chapter) continue;
      choices.push({
        id: row.id,
        revision: String(d.revisionId),
        title,
        subject,
        chapter,
        topic,
        type: String(d.type),
        curriculum: c.id,
        topicId: t.id,
        subjectId: String(sid),
      });
      if (choices.length === 16) return choices;
    }
  }
  return choices;
}

export async function grounding(
  tx: Tx,
  l: ResolvedLearner,
  s: Awaited<ReturnType<typeof sources>>[number],
) {
  const access = accessFor(l, tx);
  const m = await access.membership();
  const premium =
    m.status === "active" &&
    m.plan.status === "active" &&
    [m.curriculumId, m.plan.curriculumId].every((id) => id == null || id === s.curriculum);
  const [body, progress, topic] = await tx.getAll(
    db().doc("contentRevisions/" + s.revision),
    db().doc("learningProgress/" + l.uid + "_" + s.id),
    db().doc("topics/" + s.topicId),
    { fieldMask: ["blocks", "descriptionEn", "descriptionHi", "state", "publishedRevisionId"] },
  );
  const blocks: unknown = body?.get("blocks");
  const references = [
    ...(Array.isArray(blocks) ? blocks.slice(0, 20).map((b) => label(b?.text)) : []),
    label(body?.get("descriptionEn")),
    label(body?.get("descriptionHi")),
    label(topic?.get("descriptionEn")),
    label(topic?.get("descriptionHi")),
  ]
    .filter(Boolean)
    .slice(0, 8);
  const context: Context = {
    board: l.boardId,
    grade: l.grade,
    stream: l.streamId,
    subject: s.subject,
    chapter: s.chapter,
    topic: s.topic,
    preferred: [...l.contentLanguages],
    progress:
      progress?.get("publishedRevisionId") === s.revision
        ? (progress.get("state") ?? "unknown")
        : "unknown",
    releasedPercent: await releasedScore(tx, l, s.curriculum, s.topicId, s.subjectId, access),
  };
  return { context, references, premium };
}
