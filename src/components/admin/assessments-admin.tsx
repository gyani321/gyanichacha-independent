"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AuthErrorAlert, AuthSuccessAlert } from "@/components/auth/auth-ui";
import { PageHeader, AdminTable, adminTableCellClass, adminTableCellMutedClass, adminInputClass, adminSelectClass, FilterLabel } from "./admin-ui";
import { collectPages } from "./curriculum-explorer-utils";
import { listCurricula, listSubjects, type CurriculumRecord, type SubjectRecord } from "@/services/accounts/curriculum-service";
import { listContentRevisions, type ContentRevision } from "@/services/cms/cms-service";
import {
  archiveAssessment,
  createAssessment,
  getAdminAttemptDetail,
  getGamificationConfig,
  gradeSubjectiveAnswer,
  listAdminAssessments,
  listAdminAttempts,
  publishAssessment,
  type AdminAssessmentRow,
} from "@/services/learning/assessment-service";

/**
 * Super Admin assessment management (Phase 7M): draft creation from
 * PUBLISHED questions, publish/archive, attempt oversight with subjective
 * grading, and read-only reward configuration. All mutations are server
 * callables enforcing scope/roles; the client never grades or balances.
 */
export function AssessmentsAdminView() {
  const t = useTranslations("auth.assessments");
  const tc = useTranslations("auth.cms.common");
  const [assessments, setAssessments] = useState<readonly AdminAssessmentRow[]>([]);
  const [curricula, setCurricula] = useState<readonly CurriculumRecord[]>([]);
  const [subjects, setSubjects] = useState<readonly SubjectRecord[]>([]);
  const [questions, setQuestions] = useState<readonly ContentRevision[]>([]);
  const [attempts, setAttempts] = useState<readonly Record<string, unknown>[]>([]);
  const [config, setConfig] = useState<Awaited<ReturnType<typeof getGamificationConfig>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Create form state
  const [titleEn, setTitleEn] = useState("");
  const [kind, setKind] = useState<"practice" | "chapter_test" | "subject_test">("practice");
  const [curriculumId, setCurriculumId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [passPercent, setPassPercent] = useState("60");
  const [timeLimitMin, setTimeLimitMin] = useState("");
  const [negative, setNegative] = useState("0");
  const [resultsMode, setResultsMode] = useState<"full" | "score_only">("full");
  const [bonusOnly, setBonusOnly] = useState(false);
  const [picked, setPicked] = useState<Record<string, { revisionId: string; marks: string }>>({});
  const [creating, setCreating] = useState(false);

  // Subjective grading state
  const [gradingDetail, setGradingDetail] = useState<Awaited<ReturnType<typeof getAdminAttemptDetail>> | null>(null);
  const [gradeMarks, setGradeMarks] = useState<Record<string, string>>({});

  const eligibleQuestions = questions.filter((q) => q.curriculumId === curriculumId && q.subjectId === subjectId);
  const selectedCurriculum = curricula.find((c) => c.id === curriculumId);
  const subjectOptions = subjects.filter((s) => !selectedCurriculum || selectedCurriculum.subjectIds.includes(s.id));

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, curr, subs, qs, atts, cfg] = await Promise.all([
        listAdminAssessments(),
        collectPages((c) => listCurricula({ limit: 50, ...(c ? { cursor: c } : {}) }).then((r) => ({ items: r.curricula, nextCursor: r.nextCursor }))).catch(() => []),
        listSubjects({ limit: 50 }).then((r) => r.subjects).catch(() => []),
        listContentRevisions({ type: "question", status: "published", limit: 50 }).then((r) => r.items).catch(() => []),
        listAdminAttempts().then((r) => r.items).catch(() => []),
        getGamificationConfig().catch(() => null),
      ]);
      setAssessments(list);
      setCurricula(curr);
      setSubjects(subs);
      setQuestions(qs);
      setAttempts(atts);
      setConfig(cfg);
    } catch {
      setError(tc("loadError"));
    } finally {
      setLoading(false);
    }
  }, [tc]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await reload();
      void cancelled;
    })();
    return () => {
      cancelled = true;
    };
  }, [reload, reloadKey]);

  async function act(fn: () => Promise<unknown>, done: string) {
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(done);
      setReloadKey((k) => k + 1);
    } catch {
      setError(tc("loadError"));
    }
  }

  async function handleCreate() {
    const selected = Object.entries(picked).map(([contentId, v]) => ({
      contentId,
      revisionId: v.revisionId,
      marks: Number(v.marks) > 0 ? Number(v.marks) : 1,
    }));
    if (!titleEn.trim() || !curriculumId || !subjectId || selected.length === 0) {
      setError(tc("loadError"));
      return;
    }
    setCreating(true);
    try {
      await createAssessment({
        titleEn: titleEn.trim(),
        kind,
        curriculumId,
        subjectId,
        questions: selected,
        passPercent: Math.min(100, Math.max(0, Number(passPercent) || 60)),
        timeLimitSec: timeLimitMin ? Math.round(Number(timeLimitMin) * 60) : null,
        negativePerWrong: Math.max(0, Number(negative) || 0),
        resultsMode,
        bonusOnly,
      });
      setNotice(t("adminCreated"));
      setTitleEn("");
      setPicked({});
      setReloadKey((k) => k + 1);
    } catch {
      setError(tc("loadError"));
    } finally {
      setCreating(false);
    }
  }

  async function openGrading(attemptId: string) {
    setError(null);
    try {
      const detail = await getAdminAttemptDetail(attemptId);
      setGradingDetail(detail);
      setGradeMarks({});
    } catch {
      setError(tc("loadError"));
    }
  }

  const subjectiveQuestions = (gradingDetail?.questions ?? []).filter(
    (q) => q.questionType === "short_answer" || q.questionType === "long_answer",
  );

  return (
    <div className="space-y-6">
      <PageHeader title={t("adminTitle")} description={t("intro")} />
      <AuthErrorAlert message={error} />
      <AuthSuccessAlert message={notice} />

      <section aria-labelledby="assess-admin-create" className="space-y-3 rounded-lg border border-border bg-surface p-4 shadow-card">
        <h2 id="assess-admin-create" className="font-display text-base font-bold text-ink">{t("adminCreate")}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <FilterLabel label={t("colTitle")}>
            <input className={adminInputClass} value={titleEn} onChange={(e) => setTitleEn(e.target.value)} />
          </FilterLabel>
          <FilterLabel label={t("adminKindPractice")}>
            <select className={adminSelectClass} value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
              <option value="practice">{t("adminKindPractice")}</option>
              <option value="chapter_test">{t("adminKindChapter")}</option>
              <option value="subject_test">{t("adminKindSubject")}</option>
            </select>
          </FilterLabel>
          <FilterLabel label={t("colLocation")}>
            <select className={adminSelectClass} value={curriculumId} onChange={(e) => { setCurriculumId(e.target.value); setSubjectId(""); setPicked({}); }}>
              <option value="">—</option>
              {curricula.map((c) => (
                <option key={c.id} value={c.id}>{c.titleEn ?? c.id} (Class {c.grade ?? "—"})</option>
              ))}
            </select>
          </FilterLabel>
          <FilterLabel label={t("colTitle")}>
            <select className={adminSelectClass} value={subjectId} onChange={(e) => { setSubjectId(e.target.value); setPicked({}); }}>
              <option value="">—</option>
              {subjectOptions.map((s) => (
                <option key={s.id} value={s.id}>{s.nameEn ?? s.id}</option>
              ))}
            </select>
          </FilterLabel>
          <FilterLabel label={t("passMark", { percent: "{percent}" }).replace(" {percent}%", "")}>
            <input type="number" min={0} max={100} className={adminInputClass} value={passPercent} onChange={(e) => setPassPercent(e.target.value)} />
          </FilterLabel>
          <FilterLabel label={t("timeLimit", { minutes: "{minutes}" }).replace(" {minutes}", "")}>
            <input type="number" min={0} className={adminInputClass} value={timeLimitMin} onChange={(e) => setTimeLimitMin(e.target.value)} placeholder="∞" />
          </FilterLabel>
          <FilterLabel label={t("adminNegative")}>
            <input type="number" min={0} step="0.5" aria-label={t("adminNegative")} className={adminInputClass} value={negative} onChange={(e) => setNegative(e.target.value)} placeholder="0" />
          </FilterLabel>
          <FilterLabel label={t("colActions")}>
            <select className={adminSelectClass} value={resultsMode} onChange={(e) => setResultsMode(e.target.value as typeof resultsMode)}>
              <option value="full">{t("adminResultsFull")}</option>
              <option value="score_only">{t("adminResultsScoreOnly")}</option>
            </select>
          </FilterLabel>
          <label className="flex min-h-10 items-end gap-2 pb-1 text-sm font-medium text-ink-soft">
            <input type="checkbox" checked={bonusOnly} onChange={(e) => setBonusOnly(e.target.checked)} className="size-4 accent-brand" />
            {t("adminBonusOnly")}
          </label>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-bold text-ink">{t("adminQuestions")}</p>
          {eligibleQuestions.length === 0 ? (
            <p className="text-sm text-muted">{t("adminNoQuestions")}</p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border">
              {eligibleQuestions.map((q) => {
                const checked = q.contentId in picked;
                return (
                  <li key={q.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                    <label className="flex min-w-0 flex-1 items-center gap-2 text-sm text-ink">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setPicked((prev) => {
                            const next = { ...prev };
                            if (e.target.checked) {
                              next[q.contentId] = { revisionId: q.id, marks: String(q.suggestedMarks ?? 1) };
                            } else {
                              delete next[q.contentId];
                            }
                            return next;
                          })
                        }
                        className="size-4 shrink-0 accent-brand"
                      />
                      <span className="min-w-0 flex-1 truncate">{q.titleEn || String(q.statementEn ?? "") || q.contentId}</span>
                    </label>
                    {checked ? (
                      <input
                        type="number"
                        min={0}
                        max={100}
                        aria-label={t("adminMarks")}
                        value={picked[q.contentId]?.marks ?? "1"}
                        onChange={(e) =>
                          setPicked((prev) => prev[q.contentId] ? { ...prev, [q.contentId]: { ...prev[q.contentId], marks: e.target.value } } : prev)
                        }
                        className="min-h-9 w-20 rounded-md border border-border bg-surface px-2 text-sm tabular-nums"
                      />
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <Button type="button" size="md" disabled={creating} onClick={() => void handleCreate()}>
          {t("adminCreate")}
        </Button>
      </section>

      <section aria-labelledby="assess-admin-list" className="space-y-2">
        <h2 id="assess-admin-list" className="font-display text-base font-bold text-ink">{t("available")}</h2>
        {loading ? (
          <div aria-busy="true" className="h-28 animate-pulse rounded-lg bg-surface-muted" />
        ) : assessments.length === 0 ? (
          <p className="text-sm text-muted">{t("noAssessments")}</p>
        ) : (
          <AdminTable columns={[
            { key: "title", label: t("colTitle") },
            { key: "kind", label: t("colType") },
            { key: "scope", label: t("colLocation") },
            { key: "status", label: t("colStatus") },
            { key: "actions", label: t("colActions"), className: "text-right" },
          ]}>
            {assessments.map((a) => (
              <tr key={a.id} className="hover:bg-surface-muted/50">
                <td className={adminTableCellClass}><span className="block max-w-64 truncate text-[13px] font-semibold text-ink">{a.titleEn}</span></td>
                <td className={adminTableCellMutedClass}>{a.kind}</td>
                <td className={adminTableCellMutedClass}>{a.boardId} · Class {a.grade} · {a.subjectId}</td>
                <td className={adminTableCellClass}><Badge variant={a.status === "published" ? "success" : "neutral"}>{a.status}</Badge></td>
                <td className={adminTableCellClass}>
                  <span className="flex justify-end gap-1">
                    {a.status === "draft" ? (
                      <Button type="button" variant="secondary" size="sm" onClick={() => void act(() => publishAssessment(a.id), t("adminPublished"))}>
                        {t("adminPublish")}
                      </Button>
                    ) : null}
                    {a.status !== "archived" ? (
                      <Button type="button" variant="ghost" size="sm" onClick={() => void act(() => archiveAssessment(a.id), t("adminArchived"))}>
                        {t("adminArchive")}
                      </Button>
                    ) : null}
                  </span>
                </td>
              </tr>
            ))}
          </AdminTable>
        )}
      </section>

      <section aria-labelledby="assess-admin-attempts" className="space-y-2">
        <h2 id="assess-admin-attempts" className="font-display text-base font-bold text-ink">{t("adminAttempts")}</h2>
        {attempts.length === 0 ? (
          <p className="text-sm text-muted">{t("noAttempts")}</p>
        ) : (
          <AdminTable columns={[
            { key: "attempt", label: t("colTitle") },
            { key: "status", label: t("colStatus") },
            { key: "score", label: t("colRevision") },
            { key: "actions", label: t("colActions"), className: "text-right" },
          ]}>
            {attempts.map((a) => (
              <tr key={String(a.attemptId)} className="hover:bg-surface-muted/50">
                <td className={`${adminTableCellMutedClass} max-w-56 truncate text-xs tabular-nums`}>{String(a.attemptId)}</td>
                <td className={adminTableCellClass}><Badge variant="neutral">{String(a.status)}</Badge></td>
                <td className={`${adminTableCellMutedClass} tabular-nums`}>
                  {a.grading && typeof a.grading === "object"
                    ? `${String((a.grading as Record<string, unknown>).scoreAwarded ?? "—")} / ${String((a.grading as Record<string, unknown>).maxMarks ?? "—")}`
                    : "—"}
                </td>
                <td className={adminTableCellClass}>
                  <span className="flex justify-end">
                    <Button type="button" variant="ghost" size="sm" onClick={() => void openGrading(String(a.attemptId))}>
                      {t("adminViewAttempt")}
                    </Button>
                  </span>
                </td>
              </tr>
            ))}
          </AdminTable>
        )}
        {gradingDetail ? (
          <div className="space-y-3 rounded-lg border border-border bg-surface p-4 shadow-card">
            <p className="text-sm font-bold text-ink">
              {t("adminGrade")} · <span className="tabular-nums text-muted">{gradingDetail.attemptId}</span>
            </p>
            {subjectiveQuestions.length === 0 ? (
              <p className="text-sm text-muted">{t("noAttempts")}</p>
            ) : (
              subjectiveQuestions.map((q) => (
                <div key={q.contentId} className="flex flex-wrap items-end gap-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{q.statementEn}</span>
                    <span className="block text-xs whitespace-pre-wrap text-muted">
                      {t("yourAnswer")}: {String(gradingDetail.answers[q.contentId] ?? t("noAnswer"))}
                    </span>
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={q.marks}
                    aria-label={t("adminMarks")}
                    value={gradeMarks[q.contentId] ?? ""}
                    onChange={(e) => setGradeMarks((prev) => ({ ...prev, [q.contentId]: e.target.value }))}
                    className="min-h-9 w-20 rounded-md border border-border bg-surface px-2 text-sm tabular-nums"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={gradeMarks[q.contentId] === undefined || gradeMarks[q.contentId] === ""}
                    onClick={() =>
                      void act(async () => {
                        await gradeSubjectiveAnswer(gradingDetail.attemptId, q.contentId, Number(gradeMarks[q.contentId]));
                        setGradingDetail(await getAdminAttemptDetail(gradingDetail.attemptId));
                      }, t("adminGraded"))
                    }
                  >
                    {t("adminGrade")}
                  </Button>
                </div>
              ))
            )}
          </div>
        ) : null}
      </section>

      {config ? (
        <section aria-labelledby="assess-admin-config" className="space-y-2">
          <h2 id="assess-admin-config" className="font-display text-base font-bold text-ink">{t("adminConfig")}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-surface p-3 shadow-card">
              <p className="text-sm font-bold text-ink">XP</p>
              <ul className="mt-1 space-y-0.5 text-xs tabular-nums text-muted">
                {Object.entries(config.xpRules).map(([k, v]) => (
                  <li key={k} className="flex justify-between"><span>{k}</span><span>{v}</span></li>
                ))}
              </ul>
            </div>
            <div className="rounded-lg border border-border bg-surface p-3 shadow-card">
              <p className="text-sm font-bold text-ink">{t("coins")}</p>
              <ul className="mt-1 space-y-0.5 text-xs tabular-nums text-muted">
                {Object.entries(config.coinRules).map(([k, v]) => (
                  <li key={k} className="flex justify-between"><span>{k}</span><span>{v}</span></li>
                ))}
                <li className="flex justify-between"><span>quizDailyXpCap</span><span>{config.quizDailyXpCap}</span></li>
              </ul>
            </div>
            <div className="rounded-lg border border-border bg-surface p-3 shadow-card">
              <p className="text-sm font-bold text-ink">{t("level", { level: "{level}", name: "{name}" }).replace(" {level}", "").replace(" {name}", "")}</p>
              <ul className="mt-1 space-y-0.5 text-xs tabular-nums text-muted">
                {config.levels.map((l) => (
                  <li key={l.name} className="flex justify-between"><span>{l.name}</span><span>{l.minXp}+</span></li>
                ))}
              </ul>
            </div>
            <div className="rounded-lg border border-border bg-surface p-3 shadow-card">
              <p className="text-sm font-bold text-ink">{t("rewards")}</p>
              <ul className="mt-1 space-y-0.5 text-xs tabular-nums text-muted">
                {config.rewards.map((r) => (
                  <li key={r.id} className="flex justify-between"><span>{r.id} · {r.kind}</span><span>{r.coins}</span></li>
                ))}
              </ul>
            </div>
          </div>
          <p className="text-xs text-muted">{t("achievements")}: {config.badges.map((b) => b.id).join(", ")}</p>
        </section>
      ) : null}
    </div>
  );
}
