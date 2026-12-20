"use client";
import { ReportContent } from "./report-content";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { AuthErrorAlert } from "@/components/auth/auth-ui";
import { useLearnerId, withLearnerQuery } from "./use-learner";
import {
  getAssessmentAttempt,
  getAssessmentResult,
  saveAssessmentAnswers,
  startAssessment,
  submitAssessment,
  type AssessmentGrading,
  type AssessmentQuestionView,
} from "@/services/learning/assessment-service";
import { getPersonalizedDashboard } from "@/services/accounts/dashboard-service";
import { cn } from "@/lib/utils";

/**
 * Assessment attempt workspace (Phase 7). One question at a time with a
 * navigator palette, debounced autosave (bounded — never per keystroke or
 * timer tick), server-enforced deadline (the countdown is display-only),
 * and a results panel honouring the server's per-assessment results policy.
 */
export function AssessmentTaker({ assessmentId }: { assessmentId: string }) {
  const t = useTranslations("auth.assessments");
  const locale = useLocale();
  const learnerId = useLearnerId();
  const searchParams = useSearchParams();
  const attemptParam = searchParams.get("attemptId")?.trim() || undefined;

  const [revision,setRevision]=useState("");
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<readonly AssessmentQuestionView[]>([]);
  const [answers, setAnswers] = useState<Record<string, string | number | boolean | string[]>>({});
  const [marked, setMarked] = useState<readonly string[]>([]);
  const [index, setIndex] = useState(0);
  const [expiresAtMs, setExpiresAtMs] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<AssessmentGrading | null>(null);
  const [lateSubmission, setLateSubmission] = useState(false);
  const [bigControls, setBigControls] = useState(false);
  const hydratedRef = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pick = (en: string | null | undefined, hi: string | null | undefined) =>
    locale === "hi" && hi ? hi : (en ?? hi ?? "");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (attemptParam) {
        const attempt = await getAssessmentAttempt(attemptParam, learnerId);
        setRevision(attempt.assessmentRevisionId);
        setAttemptId(attempt.attemptId);
        setQuestions(attempt.questions);
        setAnswers(attempt.answers);
        setMarked(attempt.markedForReview ?? []);
        setExpiresAtMs(attempt.expiresAtMs);
        hydratedRef.current = true;
        if (attempt.status !== "in_progress") {
          const res = await getAssessmentResult(attemptParam, learnerId);
          setResult(res.grading);
          setLateSubmission(res.lateSubmission);
        }
      } else {
        const started = await startAssessment(assessmentId, learnerId);
        setRevision(started.assessmentRevisionId);
        setAttemptId(started.attemptId);
        setQuestions(started.questions);
        setExpiresAtMs(started.expiresAtMs);
        hydratedRef.current = true;
      }
    } catch {
      setError(t("loadError"));
    } finally {
      setLoading(false);
    }
  }, [assessmentId, attemptParam, learnerId, t]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await load();
      void cancelled;
    })();
    return () => {
      cancelled = true;
    };
  }, [load]);

  useEffect(() => {
    getPersonalizedDashboard(learnerId)
      .then((r) => {
        if (r.status === "ok") setBigControls(r.grade <= 3);
      })
      .catch(() => undefined);
  }, [learnerId]);

  // Debounced autosave (800ms after last change; mount hydration skipped).
  useEffect(() => {
    if (!hydratedRef.current || !attemptId || result) return;
    setSaving(true);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      saveAssessmentAnswers(attemptId, answers, marked, learnerId)
        .then(() => setSaving(false))
        .catch(() => setSaving(false));
    }, 800);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [answers, marked, attemptId, learnerId, result]);

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!expiresAtMs || result) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [expiresAtMs, result]);
  const remainingMs = expiresAtMs ? expiresAtMs - nowMs : null;
  const expired = remainingMs !== null && remainingMs <= 0;
  const timeLabel = remainingMs !== null
    ? `${String(Math.max(0, Math.floor(remainingMs / 60000))).padStart(2, "0")}:${String(Math.max(0, Math.floor((remainingMs % 60000) / 1000))).padStart(2, "0")}`
    : null;

  const current = questions[index];
  const answeredCount = questions.filter((q) => {
    const a = answers[q.contentId];
    return a !== undefined && a !== "" && !(Array.isArray(a) && a.length === 0);
  }).length;

  function setAnswer(value: string | number | boolean | string[]) {
    if (!current) return;
    setAnswers((prev) => ({ ...prev, [current.contentId]: value }));
  }

  async function handleSubmit() {
    if (!attemptId) return;
    setError(null);
    try {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      setSaving(false);
      const res = await submitAssessment(attemptId, answers, learnerId);
      setResult(res.grading);
      setLateSubmission(res.lateSubmission);
      setConfirming(false);
    } catch {
      setError(t("loadError"));
    }
  }

  if (loading) {
    return (
      <div aria-busy="true" className="space-y-3">
        <p className="text-sm font-semibold text-muted">{t("loading")}</p>
        <div className="h-64 animate-pulse rounded-lg bg-surface-muted" />
      </div>
    );
  }

  if (error && questions.length === 0) {
    return (
      <div className="space-y-4">
        <AuthErrorAlert message={error} />
        <Button type="button" variant="secondary" size="sm" onClick={() => void load()}>
          {t("retry")}
        </Button>
      </div>
    );
  }

  if (result) {
    return (
      <div className="space-y-5">
        <section className="rounded-lg border border-border bg-surface p-5 shadow-card" aria-labelledby="assess-result-title">
          <h2 id="assess-result-title" className="font-display text-lg font-bold text-ink">{t("results")}</h2>
          <p className="mt-2 font-display text-2xl font-bold text-ink tabular-nums">
            {t("score", { score: result.scoreAwarded, max: result.pendingManual ? result.objectiveMax : result.maxMarks })}
            {result.percent !== null ? ` · ${t("percent", { percent: result.percent })}` : ""}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {result.pendingManual ? (
              <Badge variant="warning">{t("pendingManualShort")}</Badge>
            ) : result.passed ? (
              <Badge variant="success">{t("passed")}</Badge>
            ) : (
              <Badge variant="neutral">{t("notPassed")}</Badge>
            )}
            {lateSubmission ? <Badge variant="warning">{t("lateSubmission")}</Badge> : null}
          </div>
          {attemptId && revision && (
            <ReportContent
              kind="assessment"
              contentId={assessmentId}
              revisionId={revision}
              learnerId={learnerId}
              attemptId={attemptId}
            />
          )}
          {result.pendingManual ? <p className="mt-2 text-sm leading-6 text-muted">{t("pendingManual")}</p> : null}
        </section>

        <ol className="space-y-3">
          {result.perQuestion.map((q, i) => {
            const question = questions[i];
            const answer = answers[q.contentId];
            const answerText = Array.isArray(answer)
              ? answer.join(", ")
              : answer === undefined || answer === ""
                ? t("noAnswer")
                : String(answer);
            return (
              <li key={q.contentId} className="rounded-lg border border-border bg-surface p-4 shadow-card">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-ink">{question?.statementEn ?? q.contentId}</p>
                  <Badge variant={q.status === "correct" ? "success" : q.status === "pending_manual" ? "warning" : "neutral"}>
                    {q.status === "correct" ? t("correct") : q.status === "pending_manual" ? t("pendingManualShort") : q.status === "unanswered" ? t("notAnswered") : t("incorrect")}
                  </Badge>
                </div>
                <p className="mt-1 text-xs tabular-nums text-muted">
                  {t("yourAnswer")}: {answerText} · {q.marksAwarded ?? "—"}/{q.maxMarks}
                </p>
                {attemptId && (
                  <ReportContent
                    kind="question"
                    contentId={q.contentId}
                    revisionId={q.revisionId}
                    learnerId={learnerId}
                    attemptId={attemptId}
                  />
                )}
                {"correctAnswer" in q && q.correctAnswer !== undefined && q.correctAnswer !== null ? (
                  <p className="mt-1 text-xs font-semibold text-ink-soft">
                    {t("correctAnswer")}: {Array.isArray(q.correctAnswer) ? q.correctAnswer.join(", ") : String(q.correctAnswer)}
                  </p>
                ) : null}
                {"explanationEn" in q && q.explanationEn ? (
                  <p className="mt-1 text-sm leading-6 text-ink-soft">
                    {t("explanation")}: {pick(q.explanationEn, q.explanationHi)}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ol>

        <Link href={withLearnerQuery("/assessments", learnerId)} className={buttonStyles({ variant: "secondary", size: "md" })}>
          {t("backToAssessments")}
        </Link>
      </div>
    );
  }

  if (!current) return null;
  const controlSize = bigControls ? "min-h-14 text-base" : "min-h-11";

  return (
    <div className="space-y-4">
      <AuthErrorAlert message={error} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-ink">{t("questionOf", { current: index + 1, total: questions.length })}</p>
        <div className="flex items-center gap-2">
          {timeLabel ? (
            <Badge variant={expired ? "danger" : "neutral"} className="tabular-nums">
              {expired ? t("timeExpired") : t("timeLeft", { time: timeLabel })}
            </Badge>
          ) : null}
          <span className="text-xs text-muted" role="status">
            {saving ? t("saving") : t("saved")}
          </span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_240px]">
        <section className="rounded-lg border border-border bg-surface p-4 shadow-card sm:p-5" aria-labelledby="assess-question-title">
          {attemptId && (
            <ReportContent
              key={current.revisionId}
              kind="question"
              contentId={current.contentId}
              revisionId={current.revisionId}
              learnerId={learnerId}
              attemptId={attemptId}
            />
          )}
          <h2 id="assess-question-title" className="font-display text-lg font-bold text-ink">
            {pick(current.statementEn, current.statementHi)}
          </h2>
          <div className="mt-4">
            {current.questionType === "single_mcq" || current.questionType === "multiple_mcq" ? (
              <div className="space-y-2" role={current.questionType === "single_mcq" ? "radiogroup" : "group"} aria-label={pick(current.statementEn, current.statementHi)}>
                {current.options.map((option) => {
                  const selected = current.questionType === "single_mcq"
                    ? answers[current.contentId] === option.id
                    : Array.isArray(answers[current.contentId]) && (answers[current.contentId] as string[]).includes(option.id);
                  const toggle = () => {
                    if (current.questionType === "single_mcq") {
                      setAnswer(option.id);
                    } else {
                      const prev = Array.isArray(answers[current.contentId]) ? [...(answers[current.contentId] as string[])] : [];
                      setAnswer(prev.includes(option.id) ? prev.filter((x) => x !== option.id) : [...prev, option.id]);
                    }
                  };
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={toggle}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-lg border px-3 text-left text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand",
                        controlSize,
                        selected
                          ? "border-brand bg-brand-soft text-brand-strong"
                          : "border-border bg-surface text-ink hover:bg-surface-muted",
                      )}
                    >
                      <span aria-hidden="true" className={cn("grid size-5 shrink-0 place-items-center border", current.questionType === "single_mcq" ? "rounded-full" : "rounded", selected ? "border-brand bg-brand text-on-brand" : "border-border-strong bg-surface")}>
                        {selected ? <Icon name="check" size={12} /> : null}
                      </span>
                      {pick(option.labelEn, option.labelHi)}
                    </button>
                  );
                })}
              </div>
            ) : current.questionType === "true_false" ? (
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={pick(current.statementEn, current.statementHi)}>
                {[true, false].map((value) => (
                  <button
                    key={String(value)}
                    type="button"
                    aria-pressed={answers[current.contentId] === value}
                    onClick={() => setAnswer(value)}
                    className={cn(
                      "rounded-lg border px-5 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand",
                      controlSize,
                      answers[current.contentId] === value
                        ? "border-brand bg-brand-soft text-brand-strong"
                        : "border-border bg-surface text-ink hover:bg-surface-muted",
                    )}
                  >
                    {value ? t("trueOption") : t("falseOption")}
                  </button>
                ))}
              </div>
            ) : current.questionType === "numerical" ? (
              <input
                type="number"
                step="any"
                aria-label={pick(current.statementEn, current.statementHi)}
                value={typeof answers[current.contentId] === "number" ? String(answers[current.contentId]) : ""}
                onChange={(e) => setAnswer(e.target.value === "" ? "" : Number(e.target.value))}
                className="min-h-11 w-full max-w-xs rounded-md border border-border bg-surface px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-brand"
              />
            ) : current.questionType === "long_answer" ? (
              <textarea
                rows={6}
                aria-label={pick(current.statementEn, current.statementHi)}
                value={typeof answers[current.contentId] === "string" ? String(answers[current.contentId]) : ""}
                onChange={(e) => setAnswer(e.target.value)}
                className="w-full rounded-md border border-border bg-surface px-3 py-2.5 text-sm leading-6 text-ink focus-visible:outline-2 focus-visible:outline-brand"
              />
            ) : (
              <input
                type="text"
                aria-label={pick(current.statementEn, current.statementHi)}
                value={typeof answers[current.contentId] === "string" ? String(answers[current.contentId]) : ""}
                onChange={(e) => setAnswer(e.target.value)}
                className="min-h-11 w-full max-w-md rounded-md border border-border bg-surface px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-brand"
              />
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="md"
              className={controlSize}
              disabled={index === 0}
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
            >
              <Icon name="arrow-left" size={15} /> {t("previous")}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="md"
              className={controlSize}
              aria-pressed={marked.includes(current.contentId)}
              onClick={() =>
                setMarked((prev) =>
                  prev.includes(current.contentId) ? prev.filter((id) => id !== current.contentId) : [...prev, current.contentId],
                )
              }
            >
              <Icon name="star" size={15} /> {marked.includes(current.contentId) ? t("marked") : t("markReview")}
            </Button>
            {index < questions.length - 1 ? (
              <Button type="button" size="md" className={controlSize} onClick={() => setIndex((i) => Math.min(questions.length - 1, i + 1))}>
                {t("next")} <Icon name="arrow-right" size={15} />
              </Button>
            ) : confirming ? (
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-warning">{t("confirmSubmit")}</span>
                <Button type="button" size="md" className={controlSize} onClick={() => void handleSubmit()}>
                  {t("confirm")}
                </Button>
                <Button type="button" variant="ghost" size="md" className={controlSize} onClick={() => setConfirming(false)}>
                  {t("cancel")}
                </Button>
              </span>
            ) : (
              <Button type="button" size="md" className={controlSize} onClick={() => setConfirming(true)}>
                {t("submit")}
              </Button>
            )}
          </div>
        </section>

        <aside aria-label={t("questionOf", { current: index + 1, total: questions.length })} className="h-fit rounded-lg border border-border bg-surface p-3 shadow-card lg:sticky lg:top-20">
          <p className="text-xs font-semibold text-muted">
            {t("answered")}: {answeredCount}/{questions.length}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {questions.map((q, i) => {
              const a = answers[q.contentId];
              const isAnswered = a !== undefined && a !== "" && !(Array.isArray(a) && a.length === 0);
              const isMarked = marked.includes(q.contentId);
              return (
                <button
                  key={q.contentId}
                  type="button"
                  aria-label={`${i + 1}: ${isAnswered ? t("answered") : t("notAnswered")}${isMarked ? ` · ${t("marked")}` : ""}`}
                  aria-current={i === index ? "true" : undefined}
                  onClick={() => setIndex(i)}
                  className={cn(
                    "grid size-10 place-items-center rounded-md border text-sm font-bold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-brand",
                    i === index
                      ? "border-brand bg-brand text-on-brand"
                      : isAnswered
                        ? "border-success/50 bg-success-soft text-success"
                        : "border-border bg-surface text-ink-soft hover:bg-surface-muted",
                    isMarked && i !== index && "ring-2 ring-warning ring-offset-1",
                  )}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
        </aside>
      </div>
      {attemptId && revision && (
        <ReportContent
          key={revision}
          kind="assessment"
          contentId={assessmentId}
          revisionId={revision}
          learnerId={learnerId}
          attemptId={attemptId}
        />
      )}
    </div>
  );
}
