"use client";
import {ReportContent} from "./report-content";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button, buttonStyles } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icons";
import { AuthErrorAlert } from "@/components/auth/auth-ui";
import {
  createBookmark,
  getLearningResource,
  getTopicResources,
  recordStudySession,
  removeBookmark,
  updateLearningProgress,
  type LearningResourceDetail,
  type LearningResourceSummary,
} from "@/services/learning/learning-service";
import { getPersonalizedDashboard } from "@/services/accounts/dashboard-service";
import { getThemeIdForGrade } from "@/themes";
import { cn } from "@/lib/utils";
import { LessonBlocks } from "./lesson-blocks";
import { useLearnerId, withLearnerQuery } from "./use-learner";
import { accountErrorCode } from "@/services/accounts/account-service";

/**
 * Integrated lesson workspace (Phase 6E/6F). The detail comes from the
 * trusted backend (published revision only); opening marks in-progress,
 * completion is explicit, video position checkpoints are throttled, and
 * study time heartbeats only while the page is visible and focused.
 */
export function LearningWorkspace({ contentId }: { contentId: string }) {
  const t = useTranslations("auth.learning");
  const locale = useLocale();
  const learnerId = useLearnerId();
  const [detail, setDetail] = useState<LearningResourceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState<"bookmark" | "complete" | null>(null);
  const [topicResources, setTopicResources] = useState<LearningResourceSummary[]>([]);
  const [isLittle, setIsLittle] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastCheckpoint = useRef(0);
  const openedFor = useRef<string | null>(null);

  const pick = useCallback(
    (en: string | null, hi: string | null) =>
      locale === "hi" && hi ? hi : en ?? hi ?? "",
    [locale],
  );

  useEffect(() => {
    getPersonalizedDashboard(learnerId)
      .then((r) => {
        if (r.status === "ok") setIsLittle(getThemeIdForGrade(r.grade) === "little-explorers");
      })
      .catch(() => undefined);
  }, [learnerId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const result = await getLearningResource(contentId, learnerId);
        if (cancelled) return;
        setDetail(result);
        setNotFound(false);
        setError(false);
        if (result.topicId) {
          getTopicResources(result.topicId, learnerId)
            .then((r) => {
              if (!cancelled) setTopicResources(r.resources);
            })
            .catch(() => undefined);
        }
        // Opening counts as started (never as watched/completed).
        if (openedFor.current !== result.contentId) {
          openedFor.current = result.contentId;
          updateLearningProgress(result.contentId, "opened", { learnerId }).catch(() => undefined);
        }
      } catch (caught) {
        if (!cancelled) {
          const code = accountErrorCode(caught);
          if (code === "not-found" || code === "permission-denied") setNotFound(true);
          else setError(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [contentId, learnerId, reloadKey]);

  // Visible+focused study heartbeat (30s deltas; server caps at 45s/call).
  useEffect(() => {
    if (!detail) return;
    const session = crypto.randomUUID();
    let sequence = 0;
    let started = false;
    let last = performance.now();
    function pulse() {
      const now = performance.now();
      const seconds = Math.min(30, Math.floor((now-last)/1000));
      last = now;
      if (!started || document.visibilityState !== "visible" || !document.hasFocus() || seconds < 1 || !detail) return;
      recordStudySession(seconds, learnerId, {session,sequence:++sequence,contentId:detail.contentId}).catch(() => undefined);
    }
    function restart() {
      last = performance.now();
      if (!started && detail && document.visibilityState === "visible" && document.hasFocus()) {
        started = true;
        recordStudySession(1, learnerId, { session, sequence: 0, contentId: detail.contentId })
          .catch(() => { started = false; });
      }
    }
    restart();
    document.addEventListener("visibilitychange",restart);
    window.addEventListener("focus",restart);
    const timer = setInterval(pulse, 30_000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", restart);
      document.removeEventListener("visibilitychange",restart);
    };
  }, [detail, learnerId]);

  // Restore upload-video position once.
  useEffect(() => {
    const video = videoRef.current;
    if (video && detail?.progress.videoPositionSec) {
      video.currentTime = detail.progress.videoPositionSec;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail?.contentId]);

  async function toggleBookmark() {
    if (!detail || busy) return;
    setBusy("bookmark");
    try {
      if (detail.bookmarked) {
        await removeBookmark(detail.contentId, learnerId);
        setDetail({ ...detail, bookmarked: false });
      } else {
        await createBookmark(detail.contentId, learnerId);
        setDetail({ ...detail, bookmarked: true });
      }
    } catch {
      setError(true);
    } finally {
      setBusy(null);
    }
  }

  async function markComplete() {
    if (!detail || busy) return;
    setBusy("complete");
    try {
      await updateLearningProgress(detail.contentId, "completed", { learnerId });
      setDetail({
        ...detail,
        progress: { ...detail.progress, state: "completed" },
      });
      setTopicResources((prev) =>
        prev.map((r) =>
          r.contentId === detail.contentId ? { ...r, progressState: "completed" as const } : r,
        ),
      );
    } catch {
      setError(true);
    } finally {
      setBusy(null);
    }
  }

  if (loading) {
    return (
      <div aria-busy="true" role="status" className="space-y-3">
        <p className="text-sm font-semibold text-muted">{t("workspaceLoading")}</p>
        <div className="h-64 animate-pulse rounded-2xl bg-surface-muted" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="space-y-4">
        <p role="alert" className="rounded-xl border border-warning/30 bg-warning-soft/70 px-4 py-3 text-sm font-semibold text-warning">
          {t("resourceNotFound")}
        </p>
        <div className="flex flex-wrap gap-2">
          <Link href={withLearnerQuery("/subjects", learnerId)} className={buttonStyles({ size: "md" })}>
            {t("backToSubjects")}
          </Link>
          <Link href={withLearnerQuery("/dashboard", learnerId)} className={buttonStyles({ variant: "secondary", size: "md" })}>
            {t("navDashboard")}
          </Link>
        </div>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="space-y-4">
        <AuthErrorAlert message={t("loadError")} />
        <Button type="button" variant="secondary" size="md" onClick={() => setReloadKey((k) => k + 1)}>
          {t("retry")}
        </Button>
      </div>
    );
  }

  const title = pick(detail.titleEn, detail.titleHi);
  const completedNow = detail.progress.state === "completed";
  const bigButton = isLittle ? "min-h-14 text-base px-6" : "min-h-11";

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
      <article className="min-w-0 space-y-5">
        <nav aria-label="breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
          <Link href={withLearnerQuery("/dashboard", learnerId)} className="font-medium transition-colors hover:text-brand-strong">
            {t("navDashboard")}
          </Link>
          <span aria-hidden="true">/</span>
          <Link href={withLearnerQuery("/subjects", learnerId)} className="font-medium transition-colors hover:text-brand-strong">
            {t("navSubjects")}
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="max-w-56 truncate font-semibold text-ink sm:max-w-none">
            {title}
          </span>
        </nav>
        <header className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            <Badge variant={detail.required ? "brand" : "neutral"}>
              {detail.required ? t("requiredBadge") : t("supplementaryBadge")}
            </Badge>
            {completedNow ? (
              <Badge variant="success">
                <Icon name="check" size={12} /> {t("completed")}
              </Badge>
            ) : detail.progress.state === "in_progress" ? (
              <Badge variant="brand">{t("inProgress")}</Badge>
            ) : null}
            <Badge variant="neutral">{detail.type}</Badge>
            {detail.language ? <Badge variant="neutral">{detail.language}</Badge> : null}
          </div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            {title}
          </h1>
          {detail.descriptionEn || detail.descriptionHi ? (
            <p className="text-sm leading-6 text-muted">
              {locale === "hi" && detail.descriptionHi ? detail.descriptionHi : (detail.descriptionEn ?? detail.descriptionHi)}
            </p>
          ) : null}
        </header>

        {!learnerId && detail.topicId && detail.chapterId && detail.type !== "video" && (
          <Link href={"/tutor?source=" + encodeURIComponent(detail.contentId)} className={buttonStyles({variant:"soft"})}>
            {locale === "hi" ? "ज्ञानीचाचा से पूछें" : "Ask GyaniChacha"}
          </Link>
        )}
        <ReportContent key={detail.revisionId} kind="resource" contentId={detail.contentId} revisionId={detail.revisionId} learnerId={learnerId}/>
        <ResourceViewer
          detail={detail}
          pick={pick}
          videoRef={videoRef}
          onCheckpoint={(pos) => {
            const now = Date.now();
            if (now - lastCheckpoint.current < 15_000) return;
            lastCheckpoint.current = now;
            updateLearningProgress(detail.contentId, "checkpoint", {
              videoPositionSec: Math.floor(pos),
              learnerId,
            }).catch(() => undefined);
          }}
        />

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={detail.bookmarked ? "soft" : "secondary"}
            size="lg"
            className={bigButton}
            disabled={busy !== null}
            aria-pressed={detail.bookmarked}
            onClick={() => void toggleBookmark()}
          >
            <Icon name="star" size={17} />
            {detail.bookmarked ? t("bookmarked") : t("bookmark")}
          </Button>
          <Button
            type="button"
            size="lg"
            className={bigButton}
            disabled={busy !== null || completedNow}
            onClick={() => void markComplete()}
          >
            <Icon name="check" size={17} />
            {completedNow ? t("completed") : t("markComplete")}
          </Button>
        </div>

        <nav aria-label="Lesson" className="flex items-center justify-between gap-3">
          {detail.navigation.previousContentId ? (
            <Link
              href={withLearnerQuery(
                `/learn/${encodeURIComponent(detail.navigation.previousContentId)}`,
                learnerId,
              )}
              className={cn(buttonStyles({ variant: "secondary", size: "lg" }), bigButton)}
            >
              <Icon name="arrow-left" size={16} /> {t("prev")}
            </Link>
          ) : (
            <span />
          )}
          {detail.navigation.nextContentId ? (
            <Link
              href={withLearnerQuery(
                `/learn/${encodeURIComponent(detail.navigation.nextContentId)}`,
                learnerId,
              )}
              className={cn(buttonStyles({ size: "lg" }), bigButton)}
            >
              {t("next")} <Icon name="arrow-right" size={16} />
            </Link>
          ) : detail.topicId ? (
            <Link
              href={withLearnerQuery("/subjects", learnerId)}
              className={cn(buttonStyles({ variant: "secondary", size: "lg" }), bigButton)}
            >
              {t("backToSubjects")}
            </Link>
          ) : null}
        </nav>
      </article>

      {topicResources.length > 0 ? (
        <aside className="h-fit rounded-2xl border border-border bg-surface p-4 shadow-card lg:sticky lg:top-4">
          <h2 className="font-display text-base font-extrabold text-ink">{t("topicLessons")}</h2>
          {detail.topicId ? (
            <Link
              href={withLearnerQuery(`/assessments?topicId=${encodeURIComponent(detail.topicId)}`, learnerId)}
              className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-brand-strong hover:underline"
            >
              <Icon name="quiz" size={13} /> {t("practiceQuiz")}
            </Link>
          ) : null}
          <ul className="mt-3 space-y-1.5">
            {topicResources.map((r) => {
              const active = r.contentId === detail.contentId;
              return (
                <li key={r.contentId}>
                  <Link
                    href={withLearnerQuery(r.locked?"/membership":`/learn/${encodeURIComponent(r.contentId)}`, learnerId)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-11 items-center justify-between gap-2 rounded-xl px-3 text-sm font-semibold",
                      active
                        ? "bg-brand-soft text-brand-strong"
                        : "text-ink-soft hover:bg-surface-muted",
                    )}
                  >
                    <span className="min-w-0 truncate">{r.locked?(locale==="hi"?"बंद · ":"Locked · "):""}{pick(r.titleEn, r.titleHi)}</span>
                    {r.progressState === "completed" ? (
                      <Icon name="check" size={15} className="shrink-0 text-success" />
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </aside>
      ) : null}
    </div>
  );
}

function ResourceViewer({
  detail,
  pick,
  videoRef,
  onCheckpoint,
}: {
  detail: LearningResourceDetail;
  pick: (en: string | null, hi: string | null) => string;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  onCheckpoint: (positionSec: number) => void;
}) {
  const t = useTranslations("auth.learning");
  const title = pick(detail.titleEn, detail.titleHi);

  if (detail.type === "video" && detail.video) {
    if (detail.video.sourceType === "external" && detail.video.externalVideoId) {
      return (
        <div className="space-y-3">
          <div className="aspect-video overflow-hidden rounded-2xl border border-border bg-ink">
            <iframe
              key={detail.contentId}
              src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(detail.video.externalVideoId)}`}
              title={title}
              className="h-full w-full"
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
          <p className="text-sm">
            <a
              href={`https://www.youtube.com/watch?v=${encodeURIComponent(detail.video.externalVideoId)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-brand-strong underline decoration-brand/40 underline-offset-4"
            >
              {t("openExternal")}
            </a>
          </p>
        </div>
      );
    }
    if (detail.video.assetUrl) {
      return (
        <video
          ref={videoRef}
          key={detail.contentId}
          className="aspect-video w-full rounded-2xl border border-border bg-ink"
          controls
          preload="metadata"
          onTimeUpdate={(e) => onCheckpoint(e.currentTarget.currentTime)}
          aria-label={title}
        >
          <source src={detail.video.assetUrl} />
        </video>
      );
    }
    return (
      <div className="space-y-2 rounded-2xl border border-dashed border-border-strong bg-surface-muted/60 px-5 py-8 text-center">
        <Icon name="video" size={28} className="mx-auto text-muted" />
        <p className="text-sm font-semibold text-ink">{t("videoUnavailable")}</p>
        {detail.video.requiresStorage ? (
          <p className="text-xs leading-5 text-muted">{t("storageNote")}</p>
        ) : null}
      </div>
    );
  }

  if (detail.type === "lesson" || (detail.blocks.length > 0 && !detail.resource?.assetUrl && !detail.resource?.requiresStorage)) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6">
        <LessonBlocks blocks={detail.blocks} />
        {Object.keys(detail.imageUrls).length > 0 ? (
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {Object.entries(detail.imageUrls).map(([assetId, url]) => (
              // Server-signed emulator URLs only; alt text stays generic.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={assetId}
                src={url}
                alt=""
                className="w-full rounded-xl border border-border object-cover"
                loading="lazy"
              />
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  // note / resource (files and supplementary material)
  const kind = detail.resource?.kind ?? "resource";
  if (detail.resource?.assetUrl) {
    const isImage = kind === "image" || kind === "diagram";
    return (
      <div className="space-y-3">
        <LessonBlocks blocks={detail.blocks} />
        {isImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={detail.resource.assetUrl}
            alt={title}
            className="max-h-[70vh] w-full rounded-2xl border border-border object-contain"
          />
        ) : (
          <iframe
            key={detail.contentId}
            src={detail.resource.assetUrl}
            title={title}
            className="h-[70vh] w-full rounded-2xl border border-border bg-surface"
          />
        )}
        <p className="text-sm">
          <a
            href={detail.resource.assetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-brand-strong underline decoration-brand/40 underline-offset-4"
          >
            {t("openExternal")}
          </a>
        </p>
      </div>
    );
  }
  if (!detail.resource?.requiresStorage && (detail.descriptionEn || detail.descriptionHi)) return null;
  return (
    <div className="space-y-2 rounded-2xl border border-dashed border-border-strong bg-surface-muted/60 px-5 py-8 text-center">
      <LessonBlocks blocks={detail.blocks} />
      <Icon name="notebook" size={28} className="mx-auto text-muted" />
      <p className="text-sm font-semibold text-ink">{t("resourceUnavailable")}</p>
      {detail.resource?.requiresStorage ? (
        <p className="text-xs leading-5 text-muted">{t("storageNote")}</p>
      ) : null}
    </div>
  );
}
