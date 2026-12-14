"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AuthErrorAlert, AuthSuccessAlert } from "@/components/auth/auth-ui";
import { StatusBadge } from "./shared";
import {
  approveRevision,
  getContentRevision,
  listContentRevisions,
  listPublishedContent,
  listReviewQueue,
  publishRevision,
  rejectRevision,
  requestRevisionChanges,
  startReview,
  unpublishContent,
  type ContentRevision,
} from "@/services/cms/cms-service";

/**
 * Reviewer workspace + publishing dashboard (Phase 5G). Preview loads the
 * exact revision via getContentRevision (server-authorized); decisions are
 * transactional callables enforcing assignment + no-self-review.
 */

function usePreview() {
  const [preview, setPreview] = useState<ContentRevision | null>(null);
  const [answerKey, setAnswerKey] = useState<Record<string, unknown> | null>(null);
  const open = useCallback(async (revisionId: string) => {
    const result = await getContentRevision(revisionId);
    setPreview(result.revision);
    setAnswerKey(result.answerKey);
  }, []);
  return { preview, answerKey, open, close: () => setPreview(null) };
}

export function ReviewQueueView() {
  const t = useTranslations("auth.cms.review");
  const tc = useTranslations("auth.cms.common");
  const [items, setItems] = useState<readonly ContentRevision[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const { preview, answerKey, open, close } = usePreview();

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listReviewQueue({ limit: 50 });
      setItems(result.items);
    } catch {
      setError(tc("loadError"));
    } finally {
      setLoading(false);
    }
  }, [tc]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await listReviewQueue({ limit: 50 });
        if (!cancelled) {
          setItems(result.items);
          setError(null);
        }
      } catch {
        if (!cancelled) setError(tc("loadError"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tc]);

  async function act(fn: () => Promise<unknown>, done: string) {
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(done);
      setComment("");
      close();
      await reload();
    } catch {
      setError(tc("loadError"));
    }
  }

  return (
    <div className="space-y-4">
      <AuthErrorAlert message={error} />
      <AuthSuccessAlert message={notice} />
      {loading ? (
        <div
          aria-busy="true"
          role="status"
          className="h-36 animate-pulse rounded-2xl bg-surface-muted"
        />
      ) : items.length === 0 ? (
        <p className="text-sm text-muted">{t("empty")}</p>
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-ink">{item.titleEn}</span>
                <span className="block text-xs tabular-nums text-muted">
                  {item.type} · r{item.revisionNumber}
                  {item.reviewerUid ? ` · ${t("assigned")} ${item.reviewerUid.slice(0, 8)}…` : ""}
                </span>
              </span>
              <StatusBadge status={item.status} />
              <span className="flex flex-wrap gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void open(item.id).catch(() => setError(tc("loadError")))}
                >
                  {t("preview")}
                </Button>
                {item.status === "submitted" ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => void act(() => startReview(item.id), t("started"))}
                  >
                    {t("startReview")}
                  </Button>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      )}

      {preview ? (
        <section
          className="space-y-3 rounded-2xl border border-border bg-surface px-4 py-4"
          aria-labelledby="review-preview-title"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3
              id="review-preview-title"
              className="font-display text-base font-extrabold text-ink"
            >
              {preview.titleEn}
            </h3>
            <StatusBadge status={preview.status} />
          </div>
          <p className="text-xs font-semibold text-muted">{t("checklist")}</p>
          {preview.type === "video" && preview.videoSourceType === "external" ? (
            <p className="text-sm">
              <a
                className="font-bold text-brand-strong hover:underline"
                href={`https://www.youtube.com/watch?v=${String(preview.externalVideoId ?? "")}`}
                target="_blank"
                rel="noreferrer noopener"
              >
                {t("watchExternal")}
              </a>
            </p>
          ) : null}
          {Array.isArray(preview.blocks)
            ? (preview.blocks as { type: string; text?: string }[]).map((b, i) => (
                <p key={i} className="whitespace-pre-wrap text-sm leading-6 text-ink-soft">
                  {b.text}
                </p>
              ))
            : null}
          {answerKey ? (
            <div className="rounded-xl border border-border bg-surface-muted/50 px-3 py-2">
              <p className="text-xs font-bold uppercase tracking-wide text-muted">
                {t("answerKey")}
              </p>
              <pre className="mt-1 overflow-x-auto text-xs text-ink">
                {JSON.stringify(answerKey, null, 2)}
              </pre>
            </div>
          ) : null}
          <label className="block text-sm font-semibold text-ink-soft">
            {t("comment")}
            <textarea
              rows={3}
              className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="md"
              onClick={() =>
                void act(() => approveRevision(preview.id, comment || undefined), t("approved"))
              }
            >
              {t("approve")}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() =>
                void act(
                  () => requestRevisionChanges(preview.id, comment || undefined),
                  t("changesRequested"),
                )
              }
            >
              {t("requestChanges")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="md"
              onClick={() =>
                void act(() => rejectRevision(preview.id, comment || undefined), t("rejected"))
              }
            >
              {t("reject")}
            </Button>
            <Button type="button" variant="ghost" size="md" onClick={close}>
              {tc("cancel")}
            </Button>
          </div>
        </section>
      ) : null}
    </div>
  );
}

export function PublishingView() {
  const t = useTranslations("auth.cms.publishing");
  const tc = useTranslations("auth.cms.common");
  const [approved, setApproved] = useState<readonly ContentRevision[]>([]);
  const [published, setPublished] = useState<readonly Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reason, setReason] = useState<Record<string, string>>({});

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [a, p] = await Promise.all([
        listContentRevisions({ status: "approved", limit: 50 }),
        listPublishedContent({ limit: 50 }),
      ]);
      setApproved(a.items);
      setPublished(p.items);
    } catch {
      setError(tc("loadError"));
    } finally {
      setLoading(false);
    }
  }, [tc]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [a, p] = await Promise.all([
          listContentRevisions({ status: "approved", limit: 50 }),
          listPublishedContent({ limit: 50 }),
        ]);
        if (!cancelled) {
          setApproved(a.items);
          setPublished(p.items);
          setError(null);
        }
      } catch {
        if (!cancelled) setError(tc("loadError"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tc]);

  async function act(fn: () => Promise<unknown>, done: string) {
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(done);
      await reload();
    } catch {
      setError(tc("loadError"));
    }
  }

  if (loading) {
    return (
      <div
        aria-busy="true"
        role="status"
        className="h-36 animate-pulse rounded-2xl bg-surface-muted"
      />
    );
  }

  return (
    <div className="space-y-6">
      <AuthErrorAlert message={error} />
      <AuthSuccessAlert message={notice} />
      <section aria-labelledby="approved-title" className="space-y-3">
        <h3 id="approved-title" className="font-display text-lg font-extrabold text-ink">
          {t("approvedQueue")}
        </h3>
        {approved.length === 0 ? (
          <p className="text-sm text-muted">{t("emptyApproved")}</p>
        ) : (
          <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
            {approved.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-ink">{item.titleEn}</span>
                  <span className="block text-xs tabular-nums text-muted">
                    {item.type} · r{item.revisionNumber}
                  </span>
                </span>
                <Badge variant="success">{item.status}</Badge>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    if (window.confirm(t("confirmPublish"))) {
                      void act(() => publishRevision(item.id), t("published"));
                    }
                  }}
                >
                  {t("publish")}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="published-title" className="space-y-3">
        <h3 id="published-title" className="font-display text-lg font-extrabold text-ink">
          {t("publishedLibrary")}
        </h3>
        {published.length === 0 ? (
          <p className="text-sm text-muted">{t("emptyPublished")}</p>
        ) : (
          <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
            {published.map((item) => {
              const revisionId = String(item.revisionId ?? "");
              return (
                <li key={String(item.id)} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-ink">
                      {String(item.titleEn ?? item.id)}
                    </span>
                    <span className="block text-xs tabular-nums text-muted">
                      {String(item.type)} · {String(item.publishedAt ?? "").slice(0, 10)}
                    </span>
                  </span>
                  <input
                    aria-label={t("unpublishReason")}
                    placeholder={t("unpublishReason")}
                    className="min-h-11 rounded-lg border border-border bg-surface px-3 text-sm text-ink"
                    value={reason[revisionId] ?? ""}
                    onChange={(e) => setReason((r) => ({ ...r, [revisionId]: e.target.value }))}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={!reason[revisionId]?.trim()}
                    onClick={() =>
                      void act(
                        () => unpublishContent(revisionId, reason[revisionId]!.trim()),
                        t("unpublished"),
                      )
                    }
                  >
                    {t("unpublish")}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
