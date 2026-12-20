"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { AuthErrorAlert, AuthSuccessAlert } from "@/components/auth/auth-ui";
import { useLearnerId, withLearnerQuery } from "./use-learner";
import {
  getGamificationSummary,
  listAvailableAssessments,
  listLeaderboard,
  listMyAttempts,
  redeemReward,
  type AssessmentSummary,
  type AttemptSummary,
  type GamificationSummary,
  type LeaderboardResult,
} from "@/services/learning/assessment-service";
import { cn } from "@/lib/utils";

/**
 * My Assessments home (Phase 7): available assessments for the learner's
 * academic scope, attempt history, gamification summary (XP/level/coins/
 * streak/daily goal), achievements, rewards catalogue, and the scoped
 * leaderboard. All values come from server callables — nothing invented.
 */
export function AssessmentsHome() {
  const t = useTranslations("auth.assessments");
  const locale = useLocale();
  const learnerId = useLearnerId();
  const searchParams = useSearchParams();
  const topicId = searchParams.get("topicId")?.trim() || undefined;

  const [available, setAvailable] = useState<readonly AssessmentSummary[] | null>(null);
  const [attempts, setAttempts] = useState<readonly AttemptSummary[] | null>(null);
  const [summary, setSummary] = useState<GamificationSummary | null>(null);
  const [board, setBoard] = useState<LeaderboardResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyReward, setBusyReward] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [av, att, sum, lb] = await Promise.all([
        listAvailableAssessments(learnerId, topicId),
        listMyAttempts(learnerId),
        getGamificationSummary(learnerId),
        listLeaderboard(learnerId).catch(() => null),
      ]);
      setAvailable(av);
      setAttempts(att);
      setSummary(sum);
      setBoard(lb);
    } catch {
      setError(t("loadError"));
    }
  }, [learnerId, topicId, t]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [av, att, sum, lb] = await Promise.all([
          listAvailableAssessments(learnerId, topicId),
          listMyAttempts(learnerId),
          getGamificationSummary(learnerId),
          listLeaderboard(learnerId).catch(() => null),
        ]);
        if (!cancelled) {
          setAvailable(av);
          setAttempts(att);
          setSummary(sum);
          setBoard(lb);
        }
      } catch {
        if (!cancelled) setError(t("loadError"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [learnerId, topicId, reloadKey, t]);

  async function handleRedeem(rewardId: string) {
    setBusyReward(rewardId);
    setError(null);
    setNotice(null);
    try {
      await redeemReward(rewardId, learnerId);
      setNotice(t("redeemed"));
      await load();
    } catch {
      setError(t("loadError"));
    } finally {
      setBusyReward(null);
    }
  }

  const pick = (en: string | null | undefined, hi: string | null | undefined) =>
    locale === "hi" && hi ? hi : (en ?? hi ?? "");
  const kindLabel = (kind: string) =>
    kind === "chapter_test" ? t("chapterTestKind") : kind === "subject_test" ? t("subjectTestKind") : t("practiceKind");
  const inProgress = (attempts ?? []).find((a) => a.status === "in_progress");
  const nextLevelIn = summary?.nextLevelXp !== null && summary?.nextLevelXp !== undefined
    ? Math.max(0, summary.nextLevelXp - summary.xpTotal)
    : null;

  return (
    <div className="space-y-6">
      <AuthErrorAlert message={error} />
      <AuthSuccessAlert message={notice} />
      {error ? (
        <Button type="button" variant="secondary" size="sm" onClick={() => setReloadKey((k) => k + 1)}>
          {t("retry")}
        </Button>
      ) : null}

      {summary ? (
        <section aria-label={t("xp")} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-border bg-surface p-4 shadow-card">
            <p className="text-[11px] font-bold tracking-wide text-muted uppercase">{t("xp")}</p>
            <p className="mt-1 font-display text-2xl font-bold text-ink tabular-nums">{summary.xpTotal}</p>
            <p className="mt-0.5 text-xs text-muted">
              {t("level", { level: summary.level, name: summary.levelName })}
              {nextLevelIn !== null ? ` · ${t("levelProgress", { xp: nextLevelIn })}` : ""}
            </p>
          </div>
          <div className="rounded-lg border border-border bg-surface p-4 shadow-card">
            <p className="text-[11px] font-bold tracking-wide text-muted uppercase">{t("coins")}</p>
            <p className="mt-1 font-display text-2xl font-bold text-ink tabular-nums">{summary.coinBalance}</p>
            <p className="mt-0.5 text-xs text-muted">{t("rewardBalance", { coins: summary.coinBalance })}</p>
          </div>
          <div className="rounded-lg border border-border bg-surface p-4 shadow-card">
            <p className="text-[11px] font-bold tracking-wide text-muted uppercase">{t("streak", { count: summary.currentStreak })}</p>
            <p className="mt-1 font-display text-2xl font-bold text-ink tabular-nums">{summary.currentStreak}</p>
            <p className="mt-0.5 text-xs text-muted">{t("dailyGoal", { today: summary.todayXp, goal: summary.dailyGoalXp })}</p>
          </div>
          <div className="rounded-lg border border-border bg-surface p-4 shadow-card">
            <p className="text-[11px] font-bold tracking-wide text-muted uppercase">{t("dailyGoal")}</p>
            <div
              className="mt-2 h-2 overflow-hidden rounded-full bg-surface-muted"
              role="progressbar"
              aria-valuenow={Math.min(100, Math.round((summary.todayXp / Math.max(1, summary.dailyGoalXp)) * 100))}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={t("dailyGoal", { today: summary.todayXp, goal: summary.dailyGoalXp })}
            >
              <div
                className="h-full rounded-full bg-success transition-[width] duration-300"
                style={{ width: `${Math.min(100, Math.round((summary.todayXp / Math.max(1, summary.dailyGoalXp)) * 100))}%` }}
              />
            </div>
            <p className="mt-1.5 text-xs font-semibold text-ink-soft">
              {summary.dailyGoalMet ? t("dailyGoalMet") : t("dailyGoal", { today: summary.todayXp, goal: summary.dailyGoalXp })}
            </p>
          </div>
        </section>
      ) : null}

      <section aria-labelledby="assess-available-title" className="space-y-3">
        <h2 id="assess-available-title" className="font-display text-base font-bold tracking-tight text-ink">
          {t("available")}
        </h2>
        {available === null ? (
          <div aria-busy="true" className="h-28 animate-pulse rounded-lg bg-surface-muted" />
        ) : available.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border bg-surface px-4 py-6 text-center text-sm text-muted">
            {t("noAssessments")}
          </p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border bg-surface shadow-card">
            {available.map((a) => {
              const resume = inProgress && inProgress.assessmentId === a.id ? inProgress : null;
              return (
                <li key={a.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-ink">{pick(a.titleEn, a.titleHi)}</span>
                    <span className="block text-xs text-muted">
                      {kindLabel(a.kind)} · {t("questionsCount", { count: a.questionCount })}
                      {a.maxMarks !== null ? ` · ${t("maxMarks", { marks: a.maxMarks })}` : ""}
                      {" · "}
                      {a.timeLimitSec ? t("timeLimit", { minutes: Math.ceil(a.timeLimitSec / 60) }) : t("noTimeLimit")}
                      {" · "}
                      {t("passMark", { percent: a.passPercent })}
                      {a.bonusOnly ? ` · ${t("bonusOnly")}` : ""}
                    </span>
                  </span>
                  <Link
                    href={withLearnerQuery(a.locked?"/membership":`/assessments/${encodeURIComponent(a.id)}`, learnerId)}
                    className={buttonStyles({ size: "sm" })}
                  >
                    {a.locked?(locale==="hi"?"बंद":"Locked"):resume ? t("resume") : t("start")}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="assess-history-title" className="space-y-3">
        <h2 id="assess-history-title" className="font-display text-base font-bold tracking-tight text-ink">
          {t("attemptHistory")}
        </h2>
        {attempts === null ? (
          <div aria-busy="true" className="h-20 animate-pulse rounded-lg bg-surface-muted" />
        ) : attempts.length === 0 ? (
          <p className="text-sm text-muted">{t("noAttempts")}</p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border bg-surface shadow-card">
            {attempts.map((a) => (
              <li key={a.attemptId} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-ink">{a.assessmentId}</span>
                  <span className="block text-xs tabular-nums text-muted">
                    {a.startedAt?.slice(0, 10) ?? "—"} · {t("questionsCount", { count: a.questionCount })}
                  </span>
                </span>
                <Badge variant={a.status === "in_progress" ? "warning" : "neutral"}>{a.status}</Badge>
                <Link
                  href={withLearnerQuery(
                    `/assessments/${encodeURIComponent(a.assessmentId ?? "")}${a.status !== "in_progress" ? `?attemptId=${encodeURIComponent(a.attemptId)}` : ""}`,
                    learnerId,
                  )}
                  className={buttonStyles({ variant: "ghost", size: "sm" })}
                >
                  {a.status === "in_progress" ? t("resume") : t("results")}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {summary ? (
        <>
          <section aria-labelledby="assess-badges-title" className="space-y-3">
            <h2 id="assess-badges-title" className="font-display text-base font-bold tracking-tight text-ink">
              {t("achievements")}
            </h2>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {summary.badges.map((b) => (
                <li
                  key={b.id}
                  className={cn(
                    "rounded-lg border bg-surface px-3 py-3 shadow-card",
                    b.earned ? "border-success/40" : "border-dashed border-border opacity-70",
                  )}
                >
                  <span className="flex items-center gap-1.5 text-sm font-bold text-ink">
                    <Icon name={b.earned ? "trophy" : "lock"} size={15} className={b.earned ? "text-success" : "text-muted"} />
                    {b.id.replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase())}
                  </span>
                  <span className="mt-0.5 block text-xs leading-5 text-muted">{b.criteria}</span>
                  <span className="mt-1 block text-[11px] font-semibold text-ink-soft">
                    {b.earned
                      ? t("earnedOn", {
                          date: summary.earnedBadges.find((x) => x.badgeId === b.id)?.earnedAt?.slice(0, 10) ?? "",
                        })
                      : t("locked")}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="assess-rewards-title" className="space-y-3">
            <h2 id="assess-rewards-title" className="font-display text-base font-bold tracking-tight text-ink">
              {t("rewards")}
            </h2>
            <ul className="grid gap-2 sm:grid-cols-2">
              {summary.rewards.map((r) => {
                const owned = summary.entitlements.includes(r.id);
                const afford = summary.coinBalance >= r.coins;
                return (
                  <li key={r.id} className="flex items-center gap-3 rounded-lg border border-border bg-surface px-3 py-3 shadow-card">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-ink">{r.id}</span>
                      <span className="block text-xs tabular-nums text-muted">
                        {r.coins} {t("coins")} · {r.kind}
                      </span>
                    </span>
                    {owned ? (
                      <Badge variant="success">{t("owned")}</Badge>
                    ) : (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={!afford || busyReward === r.id}
                        aria-describedby={afford ? undefined : `reward-${r.id}-hint`}
                        onClick={() => void handleRedeem(r.id)}
                      >
                        {t("redeem")}
                      </Button>
                    )}
                    {!afford && !owned ? (
                      <span id={`reward-${r.id}-hint`} className="sr-only">
                        {t("notEnoughCoins")}
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      ) : null}

      {board ? (
        <section aria-labelledby="assess-board-title" className="space-y-2">
          <h2 id="assess-board-title" className="font-display text-base font-bold tracking-tight text-ink">
            {t("leaderboard")}
          </h2>
          {board.unavailable === "age-group" ? (
            <p className="text-sm text-muted">{t("leaderboardUnavailable")}</p>
          ) : (
            <>
              <p className="text-xs text-muted">{t("leaderboardHint")}</p>
              <ol className="divide-y divide-border rounded-lg border border-border bg-surface shadow-card">
                {board.entries.map((e) => (
                  <li key={e.rank} className={cn("flex items-center gap-3 px-4 py-2.5 text-sm", e.isMe && "bg-brand-soft/60 font-semibold")}>
                    <span className="w-6 shrink-0 text-center tabular-nums text-muted">{e.rank}</span>
                    <span className="min-w-0 flex-1 truncate text-ink">{e.displayName}</span>
                    <span className="tabular-nums text-ink-soft">{e.xpTotal ?? 0} XP</span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </section>
      ) : null}
    </div>
  );
}
