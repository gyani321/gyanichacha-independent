"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button, buttonStyles } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { StatCard } from "@/components/ui/stat-card";
import { AuthErrorAlert } from "@/components/auth/auth-ui";
import { getLearningActivity } from "@/services/learning/learning-service";
import { useGuardedLoader, useLearnerId, withLearnerQuery } from "./use-learner";

export function ActivityView() {
  const t = useTranslations("auth.learning");
  const locale = useLocale();
  const learnerId = useLearnerId();
  const { data, loading, error, reload } = useGuardedLoader((lid) =>
    getLearningActivity({ limit: 50, learnerId: lid }),
  );

  if (loading) {
    return (
      <div aria-busy="true" role="status" className="space-y-3">
        <p className="text-sm font-semibold text-muted">{t("loading")}</p>
        <div className="h-40 animate-pulse rounded-2xl bg-surface-muted" />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="space-y-4">
        <AuthErrorAlert message={t("loadError")} />
        <Button type="button" variant="secondary" size="md" onClick={reload}>
          {t("retry")}
        </Button>
      </div>
    );
  }

  const minutes = Math.floor(data.totalActiveSeconds / 60);
  const formatDate = (iso: string | null) =>
    iso
      ? new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", {
          day: "numeric",
          month: "short",
          hour: "numeric",
          minute: "2-digit",
        }).format(new Date(iso))
      : "";

  return (
    <section aria-labelledby="activity-title" className="space-y-5">
      <h1 id="activity-title" className="font-display text-2xl font-extrabold tracking-tight text-ink">
        {t("activityTitle")}
      </h1>

      {minutes > 0 ? (
        <div className="max-w-xs">
          <StatCard
            label={t("totalTime")}
            value={t("minutes", { count: minutes })}
            icon="clock"
          />
          <p className="mt-1 text-xs leading-5 text-muted">{t("studyHint")}</p>
        </div>
      ) : null}

      {data.items.length === 0 ? (
        <EmptyState
          icon="chart"
          title={t("activityEmptyTitle")}
          body={t("activityEmptyBody")}
          action={
            <Link
              href={withLearnerQuery("/subjects", learnerId)}
              className={buttonStyles({ size: "md" })}
            >
              {t("navSubjects")}
            </Link>
          }
        />
      ) : (
        <div>
          <h2 className="font-display text-lg font-extrabold text-ink">{t("recentTitle")}</h2>
          <ul className="mt-3 divide-y divide-border rounded-2xl border border-border bg-surface shadow-card">
            {data.items.map((item) => {
              const name =
                locale === "hi" && item.titleHi
                  ? item.titleHi
                  : item.titleEn ?? item.contentId;
              return (
                <li key={item.contentId} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <div className="min-w-0">
                    {item.available ? (
                      <Link
                        href={withLearnerQuery(
                          `/learn/${encodeURIComponent(item.contentId)}`,
                          learnerId,
                        )}
                        className="font-display text-sm font-bold text-ink hover:text-brand-strong"
                      >
                        {name}
                      </Link>
                    ) : (
                      <span className="font-display text-sm font-bold text-muted">{name}</span>
                    )}
                    <p className="mt-0.5 text-xs text-muted">
                      {item.completedAt
                        ? `${t("completedLabel")} · ${formatDate(item.completedAt)}`
                        : `${t("openedLabel")} · ${formatDate(item.lastAccessedAt)}`}
                    </p>
                  </div>
                  <p className="flex shrink-0 gap-1.5">
                    {item.state === "completed" ? (
                      <Badge variant="success">{t("completed")}</Badge>
                    ) : item.state === "in_progress" ? (
                      <Badge variant="brand">{t("inProgress")}</Badge>
                    ) : null}
                    {!item.available ? (
                      <Badge variant="warning">{t("resourceDeleted")}</Badge>
                    ) : null}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
