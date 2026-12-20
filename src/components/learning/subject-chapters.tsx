"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button, buttonStyles } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icons";
import { EmptyState } from "@/components/ui/empty-state";
import { ProgressBar } from "@/components/ui/progress";
import { AuthErrorAlert } from "@/components/auth/auth-ui";
import {
  getChapterTopics,
  getSubjectChapters,
  getTopicResources,
  type LearningChapterSummary,
  type LearningTopicSummary,
} from "@/services/learning/learning-service";
import { cn } from "@/lib/utils";
import { useGuardedLoader, useLearnerId, withLearnerQuery } from "./use-learner";

function stateBadge(state: LearningTopicSummary["state"], t: ReturnType<typeof useTranslations>) {
  if (state === "completed") return <Badge variant="success">{t("completed")}</Badge>;
  if (state === "in_progress") return <Badge variant="brand">{t("inProgress")}</Badge>;
  return <Badge variant="neutral">{t("notStarted")}</Badge>;
}

export function SubjectChapters({
  curriculumId,
  subjectId,
}: {
  curriculumId: string;
  subjectId: string;
}) {
  const t = useTranslations("auth.learning");
  const locale = useLocale();
  const learnerId = useLearnerId();
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [topicsByChapter, setTopicsByChapter] = useState<
    ReadonlyMap<string, LearningTopicSummary[]>
  >(new Map());
  const [topicError, setTopicError] = useState<string | null>(null);

  const { data, loading, error, reload } = useGuardedLoader((lid) =>
    getSubjectChapters(curriculumId, subjectId, lid),
  );

  async function toggleChapter(chapter: LearningChapterSummary) {
    const isOpen = expanded.has(chapter.chapterId);
    const next = new Set(expanded);
    if (isOpen) {
      next.delete(chapter.chapterId);
      setExpanded(next);
      return;
    }
    next.add(chapter.chapterId);
    setExpanded(next);
    setTopicError(null);
    try {
      const result = await getChapterTopics(chapter.chapterId, learnerId);
      setTopicsByChapter((prev) => new Map(prev).set(chapter.chapterId, result.topics));
    } catch {
      setTopicError(t("loadError"));
    }
  }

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

  const picked = (en: string | null, hi: string | null) =>
    locale === "hi" && hi ? hi : en ?? hi ?? "";
  const subjectName = picked(data.subject.nameEn, data.subject.nameHi);

  return (
    <section aria-labelledby="subject-chapters-title" className="space-y-5">
      <nav aria-label="breadcrumb">
        <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
          <li>
            <Link
              href={withLearnerQuery("/dashboard", learnerId)}
              className="font-semibold text-brand-strong hover:underline"
            >
              {t("breadcrumbHome")}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link
              href={withLearnerQuery("/subjects", learnerId)}
              className="font-semibold text-brand-strong hover:underline"
            >
              {t("subjectsCrumb")}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="font-bold text-ink">
            {subjectName}
          </li>
        </ol>
      </nav>

      <div>
        <h1 id="subject-chapters-title" className="font-display text-2xl font-extrabold tracking-tight text-ink">
          {subjectName}
        </h1>
        <p className="mt-1 text-sm leading-6 text-muted">{t("chaptersTitle")}</p>
      </div>

      <AuthErrorAlert message={topicError} />

      {data.chapters.length === 0 ? (
        <EmptyState icon="book" title={t("noChapters")} body={t("emptyBody")} />
      ) : (
        <div className="space-y-3">
          {data.chapters.map((chapter) => {
            const isOpen = expanded.has(chapter.chapterId);
            const topics = topicsByChapter.get(chapter.chapterId);
            return (
              <section
                key={chapter.chapterId}
                className="rounded-2xl border border-border bg-surface p-4 shadow-card sm:p-5"
                aria-label={picked(chapter.titleEn, chapter.titleHi)}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-display text-lg font-extrabold text-ink">
                      {chapter.order !== 9999 ? `${chapter.order}. ` : ""}
                      {picked(chapter.titleEn, chapter.titleHi)}
                    </h2>
                    {chapter.descriptionEn ? (
                      <p className="mt-1 text-sm leading-6 text-muted">
                        {locale === "hi" && chapter.descriptionHi
                          ? chapter.descriptionHi
                          : chapter.descriptionEn}
                      </p>
                    ) : null}
                    <p className="mt-2 flex flex-wrap gap-1.5">
                      {stateBadge(chapter.state, t)}
                      {!chapter.hasPublishedContent ? (
                        <Badge variant="neutral">{t("noContent")}</Badge>
                      ) : null}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant={isOpen ? "secondary" : "soft"}
                    size="sm"
                    aria-expanded={isOpen}
                    onClick={() => void toggleChapter(chapter)}
                  >
                    {isOpen ? t("collapseChapter") : t("expandChapter")}
                    <Icon
                      name={isOpen ? "chevron-left" : "chevron-right"}
                      size={15}
                      className={cn("transition-transform", isOpen && "rotate-180")}
                    />
                  </Button>
                </div>
                {chapter.progressPercent !== null ? (
                  <ProgressBar
                    label={picked(chapter.titleEn, chapter.titleHi)}
                    value={chapter.progressPercent}
                    valueLabel={t("progressOf", {
                      done: chapter.completedRequired,
                      total: chapter.totalRequired,
                    })}
                    size="sm"
                    className="mt-3"
                  />
                ) : null}
                {isOpen ? (
                  topics ? (
                    topics.length === 0 ? (
                      <p className="mt-3 text-sm text-muted">{t("noTopics")}</p>
                    ) : (
                      <ul className="mt-4 divide-y divide-border">
                        {topics.map((topic) => (
                          <TopicRow
                            key={topic.topicId}
                            topic={topic}
                            learnerId={learnerId}
                            picked={picked}
                          />
                        ))}
                      </ul>
                    )
                  ) : (
                    <p aria-busy="true" className="mt-3 text-sm font-semibold text-muted">
                      {t("loading")}
                    </p>
                  )
                ) : null}
              </section>
            );
          })}
        </div>
      )}
    </section>
  );
}

function TopicRow({
  topic,
  learnerId,
  picked,
}: {
  topic: LearningTopicSummary;
  learnerId?: string;
  picked: (en: string | null, hi: string | null) => string;
}) {
  const t = useTranslations("auth.learning");
  const locale = useLocale();
  const [resources, setResources] = useState<unknown[] | null>(null);
  const [failed, setFailed] = useState(false);

  async function loadResources() {
    if (resources !== null) return;
    try {
      const result = await getTopicResources(topic.topicId, learnerId);
      setResources(result.resources);
    } catch {
      setFailed(true);
    }
  }

  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="font-display text-base font-bold text-ink">
            {picked(topic.titleEn, topic.titleHi)}
          </p>
          <p className="mt-0.5 flex flex-wrap gap-1.5">{stateBadge(topic.state, t)}</p>
        </div>
        <button
          type="button"
          onClick={() => void loadResources()}
          className={buttonStyles({ variant: "ghost", size: "sm" })}
          aria-expanded={resources !== null}
        >
          {t("viewTopic")}
          <Icon name="arrow-right" size={15} />
        </button>
      </div>
      {failed ? (
        <p role="alert" className="mt-2 text-sm font-semibold text-danger">
          {t("loadError")}
        </p>
      ) : null}
      {resources !== null ? (
        resources.length === 0 ? (
          <p className="mt-2 text-sm text-muted">{t("topicResourcesEmpty")}</p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {resources.map((r) => {
              const resource = r as {
                  locked?: boolean;
                contentId: string;
                titleEn: string | null;
                titleHi: string | null;
                type: string;
                required: boolean;
              };
              return (
                <li key={resource.contentId}>
                  <Link
                    href={withLearnerQuery(
                      resource.locked?"/membership":`/learn/${encodeURIComponent(resource.contentId)}`,
                      learnerId,
                    )}
                    className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-border bg-surface-muted/50 px-3.5 text-sm font-semibold text-ink hover:border-border-strong"
                  >
                    <span className="min-w-0 truncate">
                      {locale === "hi" && resource.titleHi
                        ? resource.titleHi
                        : (resource.titleEn ?? resource.contentId)}
                    </span>
                    <Badge variant={resource.required ? "brand" : "neutral"}>
                      {resource.locked?(locale==="hi"?"बंद":"Locked"):resource.required ? t("requiredBadge") : t("supplementaryBadge")}
                    </Badge>
                  </Link>
                </li>
              );
            })}
          </ul>
        )
      ) : null}
    </li>
  );
}
