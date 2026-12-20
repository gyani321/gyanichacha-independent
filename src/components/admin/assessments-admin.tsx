"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AuthErrorAlert, AuthSuccessAlert } from "@/components/auth/auth-ui";
import { PageHeader, AdminTable, adminTableCellClass, adminTableCellMutedClass } from "./admin-ui";
import {AssessmentLibrary} from "@/components/cms/assessment-library";
import {
  getAdminAttemptDetail,
  getGamificationConfig,
  gradeSubjectiveAnswer,
  listAdminAttempts,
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
  const [attempts, setAttempts] = useState<readonly Record<string, unknown>[]>([]);
  const [config, setConfig] = useState<Awaited<ReturnType<typeof getGamificationConfig>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Subjective grading state
  const [gradingDetail, setGradingDetail] = useState<Awaited<ReturnType<typeof getAdminAttemptDetail>> | null>(null);
  const [gradeMarks, setGradeMarks] = useState<Record<string, string>>({});

  const reload = useCallback(async () => {
    setError(null);
    try {
      const [atts,cfg]=await Promise.all([
        listAdminAttempts().then((r) => r.items).catch(() => []),
        getGamificationConfig().catch(() => null),
      ]);
      setAttempts(atts);
      setConfig(cfg);
    } catch {
      setError(tc("loadError"));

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

      <AssessmentLibrary/>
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
