"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icons";
import { SubjectCard } from "@/components/ui/subject-card";
import { EmptyState } from "@/components/ui/empty-state";
import { AuthErrorAlert } from "@/components/auth/auth-ui";
import { getMyLearningSubjects } from "@/services/learning/learning-service";
import { getThemeIdForGrade } from "@/themes";
import { subjectIconFor } from "./subject-icon";
import { useGuardedLoader, useLearnerId, withLearnerQuery } from "./use-learner";
import { useEffect, useState } from "react";
import { getPersonalizedDashboard } from "@/services/accounts/dashboard-service";

export function MySubjects() {
  const t = useTranslations("auth.learning");
  const locale = useLocale();
  const learnerId = useLearnerId();
  const [grade, setGrade] = useState<number | null>(null);

  const { data, loading, error, reload } = useGuardedLoader((lid) =>
    getMyLearningSubjects(lid),
  );

  useEffect(() => {
    getPersonalizedDashboard(learnerId)
      .then((r) => {
        if (r.status === "ok") setGrade(r.grade);
      })
      .catch(() => undefined);
  }, [learnerId]);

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

  const themeId = grade !== null ? getThemeIdForGrade(grade) : "young-explorers";
  const variant =
    themeId === "little-explorers"
      ? "picture"
      : themeId === "young-explorers"
        ? "adventure"
        : "dashboard";

  return (
    <section aria-labelledby="subjects-title" className="space-y-5">
      <div>
        <h1 id="subjects-title" className="font-display text-2xl font-extrabold tracking-tight text-ink">
          {t("subjectsTitle")}
        </h1>
        <p className="mt-1 text-sm leading-6 text-muted">{t("subjectsSubtitle")}</p>
      </div>
      {data.subjects.length === 0 ? (
        <EmptyState
          icon="book"
          title={t("emptyTitle")}
          body={t("emptyBody")}
          action={
            <Link
              href={withLearnerQuery("/dashboard", learnerId)}
              className="inline-flex min-h-11 items-center rounded-full bg-brand px-4 text-sm font-bold text-on-brand"
            >
              {t("navDashboard")}
            </Link>
          }
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.subjects.map((subject) => {
            const name =
              locale === "hi" && subject.nameHi ? subject.nameHi : subject.nameEn;
            const href = withLearnerQuery(
              `/subjects/${encodeURIComponent(subject.curriculumId)}/${encodeURIComponent(subject.subjectId)}`,
              learnerId,
            );
            return (
              <li key={`${subject.curriculumId}:${subject.subjectId}`} className="min-w-0">
                <Link href={href} className="block rounded-card focus-visible:outline-2 focus-visible:outline-brand">
                  <SubjectCard
                    variant={variant}
                    title={name}
                    icon={subjectIconFor(subject.subjectId, subject.nameEn)}
                    meta={
                      subject.hasPublishedContent
                        ? `${t("chaptersCount", { count: subject.chapterCount })} · ${t("resourcesCount", { count: subject.publishedResourceCount })}`
                        : t("noContent")
                    }
                    progress={subject.progressPercent ?? undefined}
                    progressLabel={name}
                    progressValueLabel={
                      subject.totalRequired > 0
                        ? t("progressOf", {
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
                                <Icon name="check" size={12} /> {t("completed")}
                              </Badge>
                            )
                          : undefined
                        : <Badge variant="neutral">{t("noContent")}</Badge>
                    }
                  />
                </Link>
                <p className="sr-only">
                  <Icon name="arrow-right" size={14} /> {t("viewSubject")}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
