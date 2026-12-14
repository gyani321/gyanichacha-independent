"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { buttonStyles } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icons";
import { Mascot } from "@/components/brand/mascot";
import { SubjectCard } from "@/components/ui/subject-card";
import { StatCard } from "@/components/ui/stat-card";
import { DevEnvironmentNotice, AuthErrorAlert } from "@/components/auth/auth-ui";
import { useAuth } from "@/components/auth/auth-provider";
import { SubjectScene } from "@/components/preview/subject-scene";
import {
  getPersonalizedDashboard,
  type DashboardResult,
  type PersonalizedDashboardData,
} from "@/services/accounts/dashboard-service";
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

  return <DashboardBody key={`${user?.uid}:${result.profileId}`} data={result} />;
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

function DashboardBody({ data }: { data: PersonalizedDashboardData }) {
  const t = useTranslations("auth.dashboard");
  const ts = useTranslations("subjects");
  const tt = useTranslations("themes");
  const themeId = getThemeIdForGrade(data.grade);
  const theme = LEARNING_THEMES[themeId];
  const subjectName = (id: string) =>
    id === "mathematics" ? ts("mathematics") : id === "science" ? ts("science") : id;
  const subjectIcon = (id: string) =>
    id === "mathematics"
      ? ("math" as const)
      : id === "science"
        ? ("science" as const)
        : ("book" as const);

  return (
    <div className={cn("space-y-5", theme.presentation.paletteClass)}>
      <DevEnvironmentNotice />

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

      <section aria-labelledby="dash-subjects-title">
        <h3 id="dash-subjects-title" className="font-display text-lg font-extrabold text-ink">
          {t("subjectsTitle")}
        </h3>
        <p className="mt-1 text-xs leading-5 text-muted">
          {data.curriculum.available ? t("contentAvailable") : t("contentLater")}
        </p>
        {themeId === "little-explorers" ? (
          <ul className="mt-3 grid grid-cols-2 gap-3">
            {data.curriculum.subjects.map((subject) => (
              <li key={subject.id} className="min-w-0">
                <article className="flex h-full flex-col items-center rounded-[1.5rem] border border-border bg-surface p-3 text-center shadow-card">
                  <SubjectScene subjectId={subject.id === "science" ? "evs" : subject.id} />
                  <h4 className="mt-3 font-display text-base font-bold text-ink">
                    {subjectName(subject.id)}
                  </h4>
                  <span className="mt-2">
                    <Badge variant={subject.status === "available" ? "success" : "neutral"}>
                      {subject.status === "available" ? t("subjectAvailable") : t("subjectPlanned")}
                    </Badge>
                  </span>
                </article>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {data.curriculum.subjects.map((subject) => (
              <li key={subject.id} className="min-w-0">
                <SubjectCard
                  variant={themeId === "young-explorers" ? "adventure" : "dashboard"}
                  title={subjectName(subject.id)}
                  icon={subjectIcon(subject.id)}
                  badge={
                    <Badge variant={subject.status === "available" ? "success" : "neutral"}>
                      {subject.status === "available" ? t("subjectAvailable") : t("subjectPlanned")}
                    </Badge>
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label={t("xp")} value={`${data.economy.xpTotal}`} icon="sparkles" />
        <StatCard
          label={t("coins")}
          value={`${data.economy.coinBalance}`}
          hint={t("coinsHint")}
          icon="coins"
          tone="accent"
        />
        <StatCard label={t("level")} value={`${data.economy.level}`} icon="badge" tone="success" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <EmptyPanel
          icon="chart"
          title={t("progressTitle")}
          body={data.economy.xpTotal > 0 ? t("progressBodyRecorded") : t("progressEmpty")}
        />
        <EmptyPanel icon="trophy" title={t("achievementsTitle")} body={t("achievementsEmpty")} />
      </div>
    </div>
  );
}

function EmptyPanel({
  icon,
  title,
  body,
}: {
  icon: "chart" | "trophy";
  title: string;
  body: string;
}) {
  return (
    <section className="rounded-card border border-border border-dashed bg-surface px-4 py-5 text-center">
      <span className="mx-auto grid size-11 place-items-center rounded-2xl bg-surface-muted text-muted">
        <Icon name={icon} size={20} />
      </span>
      <h3 className="mt-2 font-display text-base font-extrabold text-ink">{title}</h3>
      <p className="mx-auto mt-1 max-w-xs text-sm leading-6 text-muted">{body}</p>
    </section>
  );
}
