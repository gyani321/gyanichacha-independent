import { isRequiredResourceType, effectiveResourceState } from "../learning/progress-model";
import { ZodError } from "zod";
import { db } from "../accounts/provisioning";
import { accessFor, academicMatch } from "../learning/access";
import { languageAllowed, loadEligibleCurricula, type ResolvedLearner } from "../learning/learning";
import { deliverableAssessments } from "../learning/assessment-editor";
import { local, mean, points, range, monday, type Filter, type Policy, type Prefs } from "./model";
type Row = FirebaseFirestore.DocumentData;
type Learner = ResolvedLearner;
export const ms = (v: unknown) =>
  typeof v === "number"
    ? v
    : typeof (v as { toMillis?: unknown })?.toMillis === "function"
      ? (v as { toMillis: () => number }).toMillis()
      : 0;
const uniq = (ids: string[]) => [...new Set(ids.filter(Boolean))];
async function lookup(name: string, ids: string[], fields: string[]) {
  const keys = uniq(ids).slice(0, 120);
  const result = new Map<string, Row>();
  if (keys.length)
    for (const snap of await db().getAll(...keys.map((k) => db().doc(name + "/" + k)), {
      fieldMask: fields,
    }))
      if (snap.exists) result.set(snap.id, snap.data()!);
  return result;
}
const labels = [
  "nameEn",
  "nameHi",
  "titleEn",
  "titleHi",
  "status",
  "curriculumId",
  "chapterId",
  "subjectId",
  "hold",
];
const current = (r?: Row) => !!r && !r.hold && ["active", "published"].includes(r.status);
const matches = (f: Filter, d: Row) =>
  (!f.subject || f.subject === d.subjectId) &&
  (!f.chapter || f.chapter === d.chapterId) &&
  (!f.topic || f.topic === d.topicId);
export async function collect(
  l: Learner,
  p: Prefs,
  mode: "analysis" | "links" | "inbox" = "analysis",
) {
  const analysis = mode === "analysis";
  const recent = (q: FirebaseFirestore.Query, field: string) => q.orderBy(field, "desc");
  const store = db(),
    access = accessFor(l),
    profile = l.profileId;
  let partial = false;
  const { curricula, truncated } = await loadEligibleCurricula(l);
  const scopes = curricula
    .filter((c) => ["active", "published"].includes(c.status ?? ""))
    .slice(0, 5);
  if (truncated || curricula.length > 5) partial = true;
  const scope = (d: Row) =>
    scopes.some(
      (c) => c.id === d.curriculumId && academicMatch(l, c.subjectIds, d.subjectId, d.streamId),
    );
  async function rows(q: FirebaseFirestore.Query, max = 100) {
    const s = await q.limit(max + 1).get();
    if (s.size > max) partial = true;
    return s.docs.slice(0, max).map((r): Row => ({ ...r.data(), id: r.id }));
  }
  const mine = (name: string, field = "profileId") =>
    store.collection(name).where(field, "==", profile);
  const [progress, attempts, times, awards, badges, state, member] = await Promise.all([
    analysis ? rows(recent(mine("learningProgress", "learnerProfileId"), "lastAccessedAt")) : [],
    mode === "links"
      ? []
      : rows(
          recent(mine("assessmentAttempts"), "startedAt").select(
            "startedAt",
            "submittedAt",
            "status",
            "assessmentId",
            "assessmentRevisionId",
            "academicScope",
            "gradingRules.resultsMode",
            "grading.percent",
            "grading.pendingManual",
            "reportingOutcomes",
          ),
          60,
        ),
    analysis ? rows(recent(mine("studyIntervals"), "stamp")) : [],
    analysis ? rows(recent(mine("xpEvents"), "createdAt")) : [],
    mode === "links" ? [] : rows(recent(mine("achievements"), "earnedAt"), 40),
    analysis ? store.doc("learnerState/" + profile).get() : null,
    access.membership(),
  ]);
  const published: Row[] = [],
    exams: Row[] = [];
  for (const c of scopes) {
    const base = store.collection("publishedContent").where("curriculumId", "==", c.id);
    published.push(
      ...(await rows(
        base
          .where("type", "in", ["lesson", "video", "note", "resource"])
          .select(
            "type",
            "contentId",
            "revisionId",
            "subjectId",
            "chapterId",
            "topicId",
            "curriculumId",
            "streamId",
            "language",
            "titleEn",
            "titleHi",
            "hold",
            "restricted",
            "accessPolicy",
            "publishedAt",
            "bonusOnly",
          ),
        60,
      )),
    );
    exams.push(
      ...(await rows(
        store
          .collection("assessments")
          .where("curriculumId", "==", c.id)
          .where("status", "==", "published")
          .select(
            "titleEn",
            "titleHi",
            "revisionId",
            "publishedAt",
            "curriculumId",
            "subjectId",
            "chapterId",
            "topicId",
            "language",
            "streamId",
            "questions",
            "status",
            "hold",
            "accessPolicy",
            "bonusOnly",
            "maxAttempts",
          ),
        12,
      )),
    );
  }
  const all = [...published, ...exams];
  const [chapters, topics, subjects, controls, headers, versions] = await Promise.all([
    lookup(
      "chapters",
      all.map((r) => r.chapterId),
      labels,
    ),
    lookup(
      "topics",
      [
        ...all.map((r) => r.topicId),
        ...attempts.flatMap((r) => (r.reportingOutcomes ?? []).map((q: Row) => q.topicId)),
      ],
      labels,
    ),
    lookup(
      "subjects",
      scopes.flatMap((c) => [...c.subjectIds]),
      labels,
    ),
    lookup(
      "contentControls",
      published.map((r) => r.id),
      ["hold"],
    ),
    lookup(
      "contentRevisions",
      published.map((r) => r.revisionId),
      ["status", "type", "curriculumId", "contentId", "hold"],
    ),
    lookup(
      "assessmentRevisions",
      attempts
        .filter((r) => !r.academicScope)
        .map((r) => r.assessmentRevisionId ?? r.assessmentId + "-r1"),
      ["contentId", "curriculumId", "streamId", "subjectId", "chapterId", "topicId", "resultsMode"],
    ),
  ]);
  if (
    published.length > 120 ||
    [
      all.map((r) => r.chapterId),
      all.map((r) => r.topicId),
      scopes.flatMap((c) => c.subjectIds),
    ].some((ids) => uniq(ids).length > 120)
  )
    partial = true;
  const name = (r?: Row) =>
    String(
      (p.locale === "hi" && (r?.nameHi || r?.titleHi)) ||
        r?.nameEn ||
        r?.titleEn ||
        r?.nameHi ||
        r?.titleHi ||
        "—",
    ).slice(0, 150);
  const eligible: Row[] = [];
  for (const d of all) {
    const ch = chapters.get(d.chapterId),
      t = topics.get(d.topicId);
    const assessment = !d.type;
    const sub =
      d.subjectId ??
      ch?.subjectId ??
      scopes.find((c) => c.id === d.curriculumId && c.subjectIds.length === 1)?.subjectIds[0];
    if (
      !scope({ ...d, subjectId: sub }) ||
      !current(subjects.get(sub)) ||
      d.hold ||
      ((!assessment || d.language) && !languageAllowed(l, d.language))
    )
      continue;
    if (
      d.chapterId &&
      (!current(ch) ||
        ch?.curriculumId !== d.curriculumId ||
        (ch?.subjectId && ch.subjectId !== sub))
    )
      continue;
    if (
      d.topicId &&
      (!current(t) || t?.chapterId !== d.chapterId || t?.curriculumId !== d.curriculumId)
    )
      continue;
    if (!assessment) {
      const r = headers.get(d.revisionId);
      if (
        !r ||
        r.status !== "published" ||
        r.hold ||
        d.id !== d.contentId ||
        r.contentId !== d.id ||
        r.curriculumId !== d.curriculumId ||
        r.type !== d.type ||
        controls.get(d.id)?.hold ||
        (d.restricted && !d.accessPolicy)
      )
        continue;
    }
    if (
      await access
        .allows({
          contentId: d.id,
          curriculumId: d.curriculumId,
          assessment,
          accessPolicy: d.accessPolicy,
          bonusOnly: d.bonusOnly === true,
        })
        .catch((error) => {
          if (error instanceof ZodError) {
            partial = true;
            return false;
          }
          throw error;
        })
    )
      eligible.push({ ...d, subjectId: sub, title: name(d) });
  }
  const allowed = await deliverableAssessments(
    eligible.filter((d) => !d.type).map((data) => ({ id: data.id, data })),
  );
  const resources = eligible.filter((d) => d.type || allowed.has(d.id));
  const active = new Map(resources.filter((d) => d.type).map((d) => [d.id, d]));
  const work = progress
    .filter((r) => active.has(r.contentId))
    .map((r): Row => ({ ...r, subjectId: active.get(r.contentId)!.subjectId }));
  const grades = attempts
    .flatMap((a) => {
      const version = versions.get(a.assessmentRevisionId ?? a.assessmentId + "-r1");
      const d =
        a.academicScope ??
        (version?.contentId === a.assessmentId
          ? version
          : exams.find(
              (e) =>
                e.id === a.assessmentId &&
                (e.revisionId ?? e.id + "-r1") ===
                  (a.assessmentRevisionId ?? a.assessmentId + "-r1"),
            ));
      if (!d || !scope(d)) {
        partial = true;
        return [];
      }
      const release = a.gradingRules?.resultsMode ?? d.resultsMode;
      const final =
        ["graded", "submitted"].includes(a.status) &&
        !a.grading?.pendingManual &&
        ["score_only", "full"].includes(release) &&
        Number.isFinite(a.grading?.percent);
      const answers: { topic: string; correct: boolean }[] =
        final && release === "full"
          ? (a.reportingOutcomes ?? [])
              .filter((q: Row) => ["correct", "incorrect"].includes(q.status))
              .map((q: Row) => ({ topic: q.topicId ?? d.topicId, correct: q.status === "correct" }))
          : [];
      return [
        {
          id: String(a.id),
          assessmentId: String(a.assessmentId),
          revision: a.assessmentRevisionId ?? a.assessmentId + "-r1",
          subjectId: String(d.subjectId ?? ""),
          chapterId: String(d.chapterId ?? ""),
          topicId: String(d.topicId ?? ""),
          status: String(a.status),
          stamp: ms(a.submittedAt ?? a.startedAt),
          score: final ? Number(a.grading.percent) : null,
          answers,
        },
      ];
    })
    .sort((a, b) => b.stamp - a.stamp);
  return {
    resources,
    work,
    grades,
    times: times.filter(scope),
    awards,
    badges,
    state: state?.data(),
    member,
    partial,
    subjects,
    topics,
    chapters,
    name,
    context: { board: l.boardId, grade: l.grade, stream: l.streamId, zone: p.zone },
  };
}
export type Data = Awaited<ReturnType<typeof collect>>;
export function aggregate(data: Data, f: Filter, policy: Policy, now = Date.now()) {
  const {
    resources,
    work,
    grades,
    times,
    awards,
    badges,
    subjects,
    topics,
    chapters,
    name,
    context,
  } = data;
  const day = (stamp: unknown) => local(ms(stamp), context.zone).day;
  const today = day(now),
    period = range(f, today, policy.yearMonth);
  const filtered = resources.filter((r) => matches(f, r));
  const required = filtered.filter((r) => isRequiredResourceType(r.type));
  const completed = (r: Row) =>
    work.find(
      (x) => x.contentId === r.id && effectiveResourceState(x, r.revisionId) === "completed",
    );
  const byChapter = uniq(required.map((r) => r.chapterId)).map((id) => {
    // A topic filter must not make an unfinished chapter appear complete.
    const all = resources.filter((r) => r.chapterId === id && isRequiredResourceType(r.type)),
      done = all.filter(completed);
    return {
      name: name(chapters.get(id)),
      total: all.length,
      done: done.length,
      finished:
        done.length === all.length
          ? Math.max(...done.map((r) => ms(completed(r)?.completedAt)))
          : 0,
    };
  });
  const coverage = required.filter(completed).length;
  const stats = (window: { from: string; to: string }) => {
    const within = (d: string) => d >= window.from && d <= window.to;
    const inside = (s: unknown) => !!s && within(day(s));
    const activity = new Map<
      string,
      { seconds: number; lessons: number; attempts: number; scores: number[] }
    >();
    function bucket(d: string) {
      if (!activity.has(d)) activity.set(d, { seconds: 0, lessons: 0, attempts: 0, scores: [] });
      return activity.get(d)!;
    }
    for (const t of times.filter((r) => matches(f, r)))
      for (const [d, v] of Object.entries(t.days ?? {}))
        if (within(d) && Number(v) > 0) bucket(d).seconds += Number(v);
    for (const r of work.filter((r) => matches(f, r)))
      if (inside(r.lastAccessedAt)) bucket(day(r.lastAccessedAt));
    const lessons = required.filter(
      (r) => r.type === "lesson" && inside(completed(r)?.completedAt),
    );
    for (const r of lessons) bucket(day(completed(r)?.completedAt)).lessons++;
    const selected = grades.filter(
      (r) =>
        inside(r.stamp) &&
        matches({ ...f, topic: undefined }, r) &&
        (!f.topic || r.topicId === f.topic || r.answers.some((a) => a.topic === f.topic)),
    );
    const scores = selected.flatMap((r) => (r.score === null ? [] : [r.score]));
    for (const r of selected) {
      const b = bucket(day(r.stamp));
      b.attempts++;
      if (r.score !== null) b.scores.push(r.score);
    }
    const daily = [...activity]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, b]) => ({
        date,
        seconds: b.seconds,
        lessons: b.lessons,
        attempts: b.attempts,
        n: b.scores.length,
        average: mean(b.scores),
      }));
    const seconds = daily.reduce((s, d) => s + d.seconds, 0);
    return {
      daily,
      seconds: seconds || null,
      days: daily.length,
      lessons: lessons.length,
      chapters: byChapter.filter((c) => inside(c.finished)).length,
      attempts: selected.length,
      submitted: selected.filter((g) => g.status !== "in_progress").length,
      pending: selected.filter((g) => g.status === "pending_manual").length,
      graded: scores.length,
      average: mean(scores),
      selected,
      scores,
    };
  };
  const { selected, scores, ...summary } = stats(period),
    prior = stats(period.previous);
  const performance = uniq([
    ...required.map((r) => r.subjectId),
    ...selected.map((g) => g.subjectId),
  ]).map((id) => {
    const group = required.filter((r) => r.subjectId === id),
      marks = selected.flatMap((g) => (g.subjectId === id && g.score !== null ? [g.score] : []));
    return {
      name: name(subjects.get(id)),
      done: group.filter(completed).length,
      total: group.length,
      n: marks.length,
      average: mean(marks),
    };
  });
  const answers = selected.flatMap((g) => g.answers).filter((a) => !f.topic || a.topic === f.topic);
  const areas = uniq(answers.map((a) => a.topic))
    .filter((k) => current(topics.get(k)) && filtered.some((r) => r.topicId === k))
    .map((k) => ({
      id: k,
      name: name(topics.get(k)),
      ...points(answers.filter((a) => a.topic === k).map((a) => a.correct)),
    }));
  const events = awards.filter(
    (a) => day(a.createdAt) >= period.from && day(a.createdAt) <= period.to,
  );
  const earned = badges.filter(
    (a) => day(a.earnedAt) >= period.from && day(a.earnedAt) <= period.to && !a.revokedAt,
  );
  const streak = Number(data.state?.currentStreak ?? 0);
  const suggested = new Set<string>();
  const suggestions = policy.priority.flatMap((reason) => {
    let target: Row | undefined;
    const weak = areas.find(
      (a) => a.missed >= 3 && filtered.some((r) => r.type && r.topicId === a.id),
    );
    switch (reason) {
      case "revise":
        if (weak) target = filtered.find((r) => r.type && r.topicId === weak.id);
        break;
      case "resume":
        target = required.find((r) => !completed(r) && work.some((w) => w.contentId === r.id));
        break;
      case "chapter":
        target = required.find(
          (r) =>
            !completed(r) &&
            r.chapterId &&
            required.some((other) => other.chapterId === r.chapterId && completed(other)),
        );
        break;
      case "practice":
        target = filtered.find(
          (r) =>
            !r.type &&
            (!r.maxAttempts ||
              grades.filter((g) => g.assessmentId === r.id && g.status !== "in_progress").length <
                r.maxAttempts),
        );
        break;
      case "review":
        target = required.find(
          (r) =>
            completed(r) &&
            day(completed(r)?.completedAt) >= period.from &&
            day(completed(r)?.completedAt) <= period.to,
        );
        break;
      case "streak":
        if (streak) target = required.find((r) => !completed(r));
        break;
    }
    if (target) {
      const key = (target.type ? "resource:" : "exam:") + target.id;
      if (suggested.has(key)) return [];
      suggested.add(key);
    }
    return target
      ? [
          {
            reason,
            title: target.title as string,
            source: target.id as string,
            revision: String(target.revisionId ?? ""),
            exam: !target.type,
            missed: reason === "revise" ? weak!.missed : 0,
            sample: reason === "revise" ? weak!.sample : 0,
          },
        ]
      : [];
  });
  const groups = (weekly: boolean) =>
    uniq(summary.daily.map((d) => (weekly ? monday(d.date) : d.date.slice(0, 7)))).map((date) => {
      const rows = summary.daily.filter(
        (d) => (weekly ? monday(d.date) : d.date.slice(0, 7)) === date,
      );
      return { date, days: rows.length, seconds: rows.reduce((s, r) => s + r.seconds, 0) };
    });
  const goalDays = stats({ from: monday(today), to: today });
  return {
    context,
    period,
    partial: data.partial,
    summary,
    coverage,
    total: required.length,
    performance,
    byChapter,
    areas: areas.map(({ name, n, accuracy, missed, sample }) => ({
      name,
      n,
      accuracy,
      missed,
      sample,
    })),
    suggestions,
    previous:
      prior.days && summary.days
        ? {
            days: prior.days,
            seconds: prior.seconds,
            average: prior.average,
            n: prior.graded,
            lessons: prior.lessons,
          }
        : null,
    distribution: [0, 50, 75, 90].map(
      (n, i) => scores.filter((s) => s >= n && s < [50, 75, 90, 101][i]!).length,
    ),
    weekly: groups(true),
    monthly: groups(false),
    streak,
    xp: events.reduce((s, r) => s + Number(r.xp ?? 0), 0),
    coins: events.reduce((s, r) => s + Math.max(0, Number(r.coins ?? 0)), 0),
    badges: earned.length,
    goals: {
      lessons: goalDays.lessons,
      practice: goalDays.submitted,
      minutes: Math.floor((goalDays.daily.find((d) => d.date === today)?.seconds ?? 0) / 60),
    },
    evidence: selected.map((g) => ({ attempt: g.id, revision: g.revision })),
  };
}
