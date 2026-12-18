"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { Button, buttonStyles } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icons";
import { Mascot } from "@/components/brand/mascot";
import { SubjectCard } from "@/components/ui/subject-card";
import { StatCard } from "@/components/ui/stat-card";
import { DevEnvironmentNotice, AuthErrorAlert } from "@/components/auth/auth-ui";
import { useAuth } from "@/components/auth/auth-provider";
import {
  getLearningActivity,
  getLearningDashboard,
  type LearningActivityItem,
  type LearningDashboardSummary,
} from "@/services/learning/learning-service";
import { subjectIconFor } from "@/components/learning/subject-icon";
import { withLearnerQuery } from "@/components/learning/use-learner";
import {
  getPersonalizedDashboard,
  type DashboardResult,
  type PersonalizedDashboardData,
} from "@/services/accounts/dashboard-service";
import { getGamificationSummary, type GamificationSummary } from "@/services/learning/assessment-service";
import { getThemeIdForGrade, LEARNING_THEMES } from "@/themes";
import { cn } from "@/lib/utils";

/**
 * Protected personalized dashboard (Phase 4B.5). Data comes only from the
 * `getPersonalizedDashboard` callable, which rechecks authorization and
 * consent server-side on every load (mount, learner switch, window focus).
 * Local state is keyed by uid+learnerId and cleared on switch/logout so a
 * previous learner's data is never shown for the next one.
 */
export function PersonalizedDashboard() {
  const t = useTranslations("auth.dashboard");
  const router = useRouter();
  const searchParams = useSearchParams();
  const { status: authStatus, user } = useAuth();
  const learnerIdParam = searchParams.get("learnerId");
  const learnerId = learnerIdParam?.trim() ? learnerIdParam : undefined;

  const [result, setResult] = useState<DashboardResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const requestSeq = useRef(0);

  // Clear previous learner data synchronously on switch/logout (render-phase
  // adjustment) so stale protected data is never shown for the new target.
  const targetKey = `${user?.uid ?? "anon"}:${learnerId ?? "self"}`;
  const [prevTargetKey, setPrevTargetKey] = useState(targetKey);
  if (prevTargetKey !== targetKey) {
    setPrevTargetKey(targetKey);
    setResult(null);
    setLoading(true);
    setError(false);
  }

  useEffect(() => {
    if (authStatus === "unauthenticated" || authStatus === "error") {
      router.replace("/login");
      return;
    }
    if (authStatus !== "authenticated" && authStatus !== "verification-required") {
      return;
    }
    // Include uid so account switching clears the previous learner's data.
    const seq = ++requestSeq.current;
    let cancelled = false;
    (async () => {
      try {
        const data = await getPersonalizedDashboard(learnerId);
        if (!cancelled && seq === requestSeq.current) {
          setResult(data);
          setError(false);
        }
      } catch {
        if (!cancelled && seq === requestSeq.current) {
          setError(true);
        }
      } finally {
        if (!cancelled && seq === requestSeq.current) {
          setLoading(false);
        }
      }
    })();
    const onFocus = () => setReloadKey((key) => key + 1);
    window.addEventListener("focus", onFocus);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", onFocus);
    };
  }, [authStatus, learnerId, router, user?.uid, reloadKey]);

  if (authStatus === "initializing" || loading) {
    return (
      <div aria-busy="true" role="status" className="space-y-3">
        <p className="text-sm font-semibold text-muted">{t("loading")}</p>
        <div className="h-40 animate-pulse rounded-2xl bg-surface-muted" />
      </div>
    );
  }

  if (error || !result) {
    return (
      <div className="space-y-4">
        <AuthErrorAlert message={t("loadError")} />
        <button
          type="button"
          onClick={() => setReloadKey((key) => key + 1)}
          className={buttonStyles({ variant: "secondary", size: "md" })}
        >
          {t("retry")}
        </button>
      </div>
    );
  }

  if (result.status === "unverified") {
    return (
      <BlockedState
        message={t("verifyFirst")}
        cta={{ href: "/verify-email", label: t("verifyCta") }}
      />
    );
  }
  if (result.status === "blocked-account") {
    return (
      <BlockedState
        message={t("blockedAccount")}
        cta={{ href: "/account", label: t("openAccount") }}
      />
    );
  }
  if (result.status === "not-provisioned") {
    return (
      <BlockedState
        message={t("provisionFirst")}
        cta={{ href: "/account", label: t("openAccount") }}
      />
    );
  }
  if (result.status === "onboarding-incomplete") {
    return (
      <BlockedState
        message={t("onboardingFirst")}
        cta={{ href: "/onboarding", label: t("openOnboarding") }}
      />
    );
  }
  if (result.status === "consent-required") {
    return (
      <BlockedState
        message={t("consentRequired")}
        cta={{ href: "/parent", label: t("openParent") }}
        secondary={{ href: "/account", label: t("openAccount") }}
      />
    );
  }
  if (result.status === "forbidden") {
    return (
      <BlockedState
        message={t("notLearnerArea")}
        cta={{ href: "/account", label: t("openAccount") }}
      />
    );
  }
  if (result.status === "learner-required") {
    return (
      <BlockedState
        message={t("selectLearnerFirst")}
        cta={{ href: "/parent", label: t("openParent") }}
      />
    );
  }

  if (result.status !== "ok") {
    return null;
  }

  return (
    <DashboardBody
      key={`${user?.uid}:${result.profileId}`}
      data={result}
      learnerId={learnerId}
    />
  );
}

function BlockedState({
  message,
  cta,
  secondary,
}: {
  message: string;
  cta: { href: string; label: string };
  secondary?: { href: string; label: string };
}) {
  return (
    <div className="space-y-4">
      <p
        role="alert"
        className="rounded-xl border border-warning/30 bg-warning-soft/70 px-4 py-3 text-sm font-semibold text-warning"
      >
        {message}
      </p>
      <div className="flex flex-wrap gap-2">
        <Link href={cta.href} className={buttonStyles({ size: "md" })}>
          {cta.label}
        </Link>
        {secondary ? (
          <Link
            href={secondary.href}
            className={buttonStyles({ variant: "secondary", size: "md" })}
          >
            {secondary.label}
          </Link>
        ) : null}
      </div>
    </div>
  );
}

function DashboardBody({
  data,
  learnerId,
}: {
  data: PersonalizedDashboardData;
  learnerId?: string;
}) {
  const t = useTranslations("auth.dashboard");
  const tl = useTranslations("auth.learning");
  const ta = useTranslations("auth.assessments");
  const tt = useTranslations("themes");
  const locale = useLocale();
  const pick = (en: string | null | undefined, hi: string | null | undefined) =>
    locale === "hi" && hi ? hi : (en ?? hi ?? "");
  const themeId = getThemeIdForGrade(data.grade);
  const theme = LEARNING_THEMES[themeId];
  const [summary, setSummary] = useState<LearningDashboardSummary | null>(null);
  const [activity, setActivity] = useState<LearningActivityItem[]>([]);
  const [summaryError, setSummaryError] = useState(false);
  const [summaryReload, setSummaryReload] = useState(0);

  const [gamification, setGamification] = useState<GamificationSummary | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [s, a] = await Promise.all([
          getLearningDashboard(learnerId),
          getLearningActivity({ limit: 5, learnerId }).catch(() => null),
        ]);
        if (!cancelled) {
          setSummary(s);
          setActivity(a?.items ?? []);
          setSummaryError(false);
        }
        // Gamification strip is additive: failures hide it, never break the dashboard.
        getGamificationSummary(learnerId)
          .then((g) => {
            if (!cancelled) setGamification(g);
          })
          .catch(() => undefined);
      } catch {
        if (!cancelled) setSummaryError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [learnerId, summaryReload]);

  const variant =
    themeId === "little-explorers"
      ? "picture"
      : themeId === "young-explorers"
        ? "adventure"
        : "dashboard";
  const minutes = summary ? Math.floor(summary.totalActiveSeconds / 60) : 0;

  return (
    <div className={cn("space-y-5", theme.presentation.paletteClass)}>
      <DevEnvironmentNotice compact />

      <section className="relative overflow-hidden rounded-[1.75rem] border border-border bg-surface p-5 shadow-card sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-strong">
              {tt(`${themeId}.name`)}
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-ink">
              {data.displayName
                ? t("greetingNamed", { name: data.displayName })
                : t("greetingPlain")}
            </h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge variant="brand">{`${t("classLabel")} ${data.grade}`}</Badge>
              <Badge variant="neutral">{data.boardId.toUpperCase()}</Badge>
              {data.streamId ? <Badge variant="neutral">{data.streamId}</Badge> : null}
              {data.academicYear ? <Badge variant="neutral">{data.academicYear}</Badge> : null}
            </div>
            {data.kind === "guardian" ? (
              <p className="mt-2 text-xs font-semibold text-muted">{t("guardianView")}</p>
            ) : null}
          </div>
          <div className="w-24 shrink-0 sm:w-32">
            <Mascot
              expression={themeId === "little-explorers" ? "encouraging" : "welcoming"}
              decorative
              className="animate-float motion-reduce:animate-none"
            />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={withLearnerQuery("/subjects", learnerId)} className={buttonStyles({ size: "sm" })}>
            {tl("navSubjects")}
          </Link>
          <Link href={withLearnerQuery("/bookmarks", learnerId)} className={buttonStyles({ variant: "secondary", size: "sm" })}>
            {tl("navBookmarks")}
          </Link>
          <Link href="/profile" className={buttonStyles({ variant: "secondary", size: "sm" })}>
            {t("profileSettings")}
          </Link>
          {data.kind === "guardian" ? (
            <Link href="/parent" className={buttonStyles({ variant: "ghost", size: "sm" })}>
              {t("backToParent")}
            </Link>
          ) : null}
          <Link href="/account" className={buttonStyles({ variant: "ghost", size: "sm" })}>
            {t("account")}
          </Link>
        </div>
      </section>

      {gamification ? (
        <section aria-label={tl("navAssessments")} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-border bg-surface p-4 shadow-card">
            <p className="text-[11px] font-bold tracking-wide text-muted uppercase">XP</p>
            <p className="mt-1 font-display text-xl font-bold text-ink tabular-nums">{gamification.xpTotal}</p>
            <p className="mt-0.5 text-xs text-muted">
              {ta("level", { level: gamification.level, name: gamification.levelName })}
              {gamification.nextLevelXp !== null
                ? ` · ${gamification.xpTotal < gamification.nextLevelXp ? `${gamification.nextLevelXp - gamification.xpTotal} XP` : ""}`
                : ""}
            </p>
          </div>
          <div className="rounded-lg border border-border bg-surface p-4 shadow-card">
            <p className="text-[11px] font-bold tracking-wide text-muted uppercase">{ta("coins")}</p>
            <p className="mt-1 font-display text-xl font-bold text-ink tabular-nums">{gamification.coinBalance}</p>
            <p className="mt-0.5 text-xs text-muted">{tl("navAssessments")}</p>
          </div>
          <div className="rounded-lg border border-border bg-surface p-4 shadow-card">
            <p className="text-[11px] font-bold tracking-wide text-muted uppercase">{ta("streak", { count: gamification.currentStreak })}</p>
            <p className="mt-1 font-display text-xl font-bold text-ink tabular-nums">{gamification.currentStreak}</p>
            <p className="mt-0.5 text-xs text-muted">
              {gamification.dailyGoalMet
                ? ta("dailyGoalMet")
                : ta("dailyGoal", { today: gamification.todayXp, goal: gamification.dailyGoalXp })}
            </p>
          </div>
          <div className="rounded-lg border border-border bg-surface p-4 shadow-card">
            <p className="text-[11px] font-bold tracking-wide text-muted uppercase">{t("continueTitle")}</p>
            <p className="mt-1 text-sm font-semibold text-ink">
              {gamification.counters.quizzesSubmitted > 0
                ? `${gamification.counters.quizzesSubmitted} · ${ta("completedAttempts")}`
                : ta("noAttempts")}
            </p>
            <Link href={withLearnerQuery("/assessments", learnerId)} className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-brand-strong hover:underline">
              {tl("navAssessments")} <Icon name="arrow-right" size={12} />
            </Link>
          </div>
        </section>
      ) : null}

      {summaryError ? (
        <div className="space-y-3">
          <AuthErrorAlert message={tl("loadError")} />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setSummaryReload((k) => k + 1)}
          >
            {tl("retry")}
          </Button>
        </div>
      ) : !summary ? (
        <div aria-busy="true" role="status" className="h-40 animate-pulse rounded-2xl bg-surface-muted" />
      ) : (
        <>
          <section aria-labelledby="dash-continue-title" className="rounded-2xl border border-border bg-surface p-5 shadow-card">
            <h3 id="dash-continue-title" className="font-display text-lg font-extrabold text-ink">
              {t("continueTitle")}
            </h3>
            {summary.continueLearning ? (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                <p className="min-w-0 font-display text-base font-bold text-ink">
                  {pick(summary.continueLearning.titleEn, summary.continueLearning.titleHi)}
                </p>
                <Link
                  href={withLearnerQuery(
                    `/learn/${encodeURIComponent(summary.continueLearning.contentId)}`,
                    learnerId,
                  )}
                  className={buttonStyles({ size: "md" })}
                >
                  {tl("continueLearning")} <Icon name="arrow-right" size={15} />
                </Link>
              </div>
            ) : (
              <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm leading-6 text-muted">{t("continueEmptyBody")}</p>
                <Link
                  href={withLearnerQuery("/subjects", learnerId)}
                  className={buttonStyles({ size: "md" })}
                >
                  {t("exploreSubjects")}
                </Link>
              </div>
            )}
          </section>

          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard
              label={tl("completed")}
              value={`${summary.completedResourceCount}`}
              icon="check"
              tone="success"
            />
            {minutes > 0 ? (
              <StatCard
                label={tl("totalTime")}
                value={t("studyTimeMinutes", { count: minutes })}
                icon="clock"
              />
            ) : null}
            <StatCard
              label={tl("navBookmarks")}
              value={`${summary.bookmarkCount}`}
              icon="star"
              tone="accent"
            />
          </div>

          <section aria-labelledby="dash-subjects-title">
            <div className="flex items-center justify-between gap-2">
              <h3 id="dash-subjects-title" className="font-display text-lg font-extrabold text-ink">
                {tl("subjectsTitle")}
              </h3>
              <Link
                href={withLearnerQuery("/subjects", learnerId)}
                className="text-sm font-bold text-brand-strong hover:underline"
              >
                {t("exploreSubjects")}
              </Link>
            </div>
            {summary.subjects.length === 0 ? (
              <div className="mt-3 rounded-2xl border border-dashed border-border-strong bg-surface px-5 py-6 text-center">
                <h4 className="font-display text-base font-extrabold text-ink">{tl("emptyTitle")}</h4>
                <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted">
                  {tl("emptyBody")}
                </p>
              </div>
            ) : (
              <ul
                className={cn(
                  "mt-3 grid gap-3 sm:grid-cols-2",
                  themeId !== "little-explorers" && "lg:grid-cols-3",
                )}
              >
                {summary.subjects.map((subject) => (
                  <li key={`${subject.curriculumId}:${subject.subjectId}`} className="min-w-0">
                    <Link
                      href={withLearnerQuery(
                        `/subjects/${encodeURIComponent(subject.curriculumId)}/${encodeURIComponent(subject.subjectId)}`,
                        learnerId,
                      )}
                      className="block rounded-card focus-visible:outline-2 focus-visible:outline-brand"
                    >
                      <SubjectCard
                        variant={variant}
                        title={pick(subject.nameEn, subject.nameHi)}
                        icon={subjectIconFor(subject.subjectId, subject.nameEn)}
                        meta={
                          subject.hasPublishedContent
                            ? tl("resourcesCount", { count: subject.publishedResourceCount })
                            : tl("noContent")
                        }
                        progress={subject.progressPercent ?? undefined}
                        progressLabel={pick(subject.nameEn, subject.nameHi)}
                        progressValueLabel={
                          subject.totalRequired > 0
                            ? tl("progressOf", {
                                done: subject.completedRequired,
                                total: subject.totalRequired,
                              })
                            : undefined
                        }
                        badge={
                          subject.hasPublishedContent
                            ? subject.state === "completed"
                              ? (
                                  <Badge variant="success">
                                    <Icon name="check" size={12} /> {tl("completed")}
                                  </Badge>
                                )
                              : undefined
                            : <Badge variant="neutral">{tl("noContent")}</Badge>
                        }
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="grid gap-4 sm:grid-cols-2">
            <section aria-labelledby="dash-recent-title" className="rounded-2xl border border-border bg-surface p-5 shadow-card">
              <div className="flex items-center justify-between gap-2">
                <h3 id="dash-recent-title" className="font-display text-base font-extrabold text-ink">
                  {t("recentTitle")}
                </h3>
                <Link
                  href={withLearnerQuery("/activity", learnerId)}
                  className="text-sm font-bold text-brand-strong hover:underline"
                >
                  {t("viewActivity")}
                </Link>
              </div>
              {activity.length === 0 ? (
                <p className="mt-2 text-sm leading-6 text-muted">{t("progressEmpty")}</p>
              ) : (
                <ul className="mt-2 divide-y divide-border">
                  {activity.map((item) => (
                    <li key={item.contentId} className="py-2">
                      {item.available ? (
                        <Link
                          href={withLearnerQuery(
                            `/learn/${encodeURIComponent(item.contentId)}`,
                            learnerId,
                          )}
                          className="text-sm font-semibold text-ink hover:text-brand-strong"
                        >
                          {pick(item.titleEn, item.titleHi) || item.contentId}
                        </Link>
                      ) : (
                        <span className="text-sm font-semibold text-muted">
                          {item.titleEn ?? tl("resourceDeleted")}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-labelledby="dash-bookmarks-title" className="rounded-2xl border border-border bg-surface p-5 shadow-card">
              <div className="flex items-center justify-between gap-2">
                <h3 id="dash-bookmarks-title" className="font-display text-base font-extrabold text-ink">
                  {t("bookmarksTitleStored")}
                </h3>
                <Link
                  href={withLearnerQuery("/bookmarks", learnerId)}
                  className="text-sm font-bold text-brand-strong hover:underline"
                >
                  {t("viewAllBookmarks")}
                </Link>
              </div>
              {summary.bookmarks.length === 0 ? (
                <p className="mt-2 text-sm leading-6 text-muted">{tl("bookmarksEmptyBody")}</p>
              ) : (
                <ul className="mt-2 divide-y divide-border">
                  {summary.bookmarks.map((bookmark) => (
                    <li key={bookmark.contentId} className="py-2">
                      <Link
                        href={withLearnerQuery(
                          `/learn/${encodeURIComponent(bookmark.contentId)}`,
                          learnerId,
                        )}
                        className="text-sm font-semibold text-ink hover:text-brand-strong"
                      >
                        {pick(bookmark.titleEn, bookmark.titleHi) || bookmark.contentId}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
