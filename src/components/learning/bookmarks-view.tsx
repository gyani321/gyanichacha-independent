"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button, buttonStyles } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icons";
import { EmptyState } from "@/components/ui/empty-state";
import { AuthErrorAlert } from "@/components/auth/auth-ui";
import {
  listMyBookmarks,
  removeBookmark,
} from "@/services/learning/learning-service";
import { useGuardedLoader, useLearnerId, withLearnerQuery } from "./use-learner";

export function BookmarksView() {
  const t = useTranslations("auth.learning");
  const locale = useLocale();
  const learnerId = useLearnerId();
  const [subjectFilter, setSubjectFilter] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const { data, loading, error, reload } = useGuardedLoader((lid) =>
    listMyBookmarks({ learnerId: lid }),
  );

  const filterOptions = useMemo(() => {
    if (!data) return [];
    const ids = [...new Set(data.bookmarks.map((b) => b.subjectId).filter(Boolean))] as string[];
    return ids;
  }, [data]);

  const visible = (data?.bookmarks ?? []).filter(
    (b) => !subjectFilter || b.subjectId === subjectFilter,
  );

  async function remove(contentId: string) {
    setBusyId(contentId);
    try {
      await removeBookmark(contentId, learnerId);
      reload();
    } catch {
      // reload surfaces the failure state if the fetch also fails
      reload();
    } finally {
      setBusyId(null);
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

  return (
    <section aria-labelledby="bookmarks-title" className="space-y-5">
      <h1 id="bookmarks-title" className="font-display text-2xl font-extrabold tracking-tight text-ink">
        {t("bookmarksTitle")}
      </h1>
      {data.bookmarks.length === 0 ? (
        <EmptyState
          icon="star"
          title={t("bookmarksEmptyTitle")}
          body={t("bookmarksEmptyBody")}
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
        <>
          {filterOptions.length > 1 ? (
            <div className="flex flex-wrap gap-2" role="group" aria-label={t("navSubjects")}>
              <button
                type="button"
                aria-pressed={subjectFilter === null}
                onClick={() => setSubjectFilter(null)}
                className={buttonStyles({ variant: subjectFilter === null ? "soft" : "secondary", size: "sm" })}
              >
                {t("filterAllSubjects")}
              </button>
              {filterOptions.map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={subjectFilter === id}
                  onClick={() => setSubjectFilter(id)}
                  className={buttonStyles({ variant: subjectFilter === id ? "soft" : "secondary", size: "sm" })}
                >
                  {id}
                </button>
              ))}
            </div>
          ) : null}
          <ul className="space-y-3">
            {visible.map((bookmark) => {
              const name =
                locale === "hi" && bookmark.titleHi
                  ? bookmark.titleHi
                  : bookmark.titleEn ?? bookmark.contentId;
              return (
                <li
                  key={bookmark.contentId}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 shadow-card"
                >
                  <div className="min-w-0">
                    <p className="truncate font-display text-base font-bold text-ink">{name}</p>
                    <p className="mt-1 flex flex-wrap gap-1.5">
                      {bookmark.type ? <Badge variant="neutral">{bookmark.type}</Badge> : null}
                      {!bookmark.available ? (
                        <Badge variant="warning">{t("bookmarkUnavailable")}</Badge>
                      ) : null}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    {bookmark.available ? (
                      <Link
                        href={withLearnerQuery(
                          `/learn/${encodeURIComponent(bookmark.contentId)}`,
                          learnerId,
                        )}
                        className={buttonStyles({ size: "sm" })}
                      >
                        <Icon name="arrow-right" size={15} /> {t("bookmarkOpen")}
                      </Link>
                    ) : null}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={busyId === bookmark.contentId}
                      onClick={() => void remove(bookmark.contentId)}
                    >
                      {t("removeBookmark")}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
