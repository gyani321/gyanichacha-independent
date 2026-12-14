"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ref, getDownloadURL } from "firebase/storage";
import { getFirebaseStorage } from "@/lib/firebase/client";
import { Button } from "@/components/ui/button";
import { AuthErrorAlert, AuthSuccessAlert } from "@/components/auth/auth-ui";
import { StatusBadge } from "./shared";
import {
  archiveContentRevision,
  getAsset,
  getContentRevision,
  listContentRevisions,
  submitContentForReview,
  type ContentRevision,
} from "@/services/cms/cms-service";

/**
 * CMS content library (Phase 5D–5F): scoped lists with preview. Preview
 * shows the exact revision (blocks rendered as text, external video as a
 * thumbnail link — never an autoplay embed; uploads via authorized
 * Storage download URLs) plus revision history. Answer keys are shown
 * only when the server returns them (reviewer/editor/super/owner).
 */

interface Props {
  type: string;
  onEdit?: (revision: ContentRevision) => void;
  onCreateNewRevision?: (revision: ContentRevision) => void;
}

const STATUS_FILTERS = [
  "",
  "draft",
  "submitted",
  "under_review",
  "changes_requested",
  "rejected",
  "approved",
  "published",
  "unpublished",
  "archived",
] as const;

export function ContentLibrary({ type, onEdit }: Props) {
  const t = useTranslations("auth.cms.library");
  const tc = useTranslations("auth.cms.common");
  const [items, setItems] = useState<readonly ContentRevision[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [preview, setPreview] = useState<ContentRevision | null>(null);
  const [previewKey, setPreviewKey] = useState<Record<string, unknown> | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [history, setHistory] = useState<readonly ContentRevision[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await listContentRevisions({
          ...(type ? { type } : {}),
          ...(status ? { status } : {}),
          ...(search ? { search } : {}),
          limit: 50,
        });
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
  }, [type, status, search, tc, reloadKey]);

  async function openPreview(revision: ContentRevision) {
    setError(null);
    try {
      const result = await getContentRevision(revision.id);
      setPreview(result.revision);
      setPreviewKey(result.answerKey);
      setHistory(result.history);
      setPreviewUrl(null);
      const assetId = typeof result.revision.assetId === "string" ? result.revision.assetId : null;
      if (assetId) {
        const asset = await getAsset(assetId).catch(() => null);
        const path = asset?.asset.path;
        if (typeof path === "string") {
          const url = await getDownloadURL(ref(getFirebaseStorage(), path)).catch(() => null);
          setPreviewUrl(url);
        }
      }
    } catch {
      setError(tc("loadError"));
    }
  }

  async function act(revisionId: string, fn: () => Promise<unknown>, done: string) {
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(done);
      setReloadKey((k) => k + 1);
    } catch {
      setError(tc("loadError"));
    }
  }

  return (
    <div className="space-y-4">
      <AuthErrorAlert message={error} />
      <AuthSuccessAlert message={notice} />
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm font-semibold text-ink-soft">
          {tc("status")}
          <select
            className="ml-2 min-h-11 rounded-lg border border-border bg-surface px-2 text-sm font-bold text-ink"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">{tc("allStatuses")}</option>
            {STATUS_FILTERS.filter(Boolean).map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold text-ink-soft">
          {tc("search")}
          <input
            className="ml-2 min-h-11 rounded-lg border border-border bg-surface px-3 text-sm text-ink"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <Button
          type="button"
          variant="secondary"
          size="md"
          onClick={() => setReloadKey((k) => k + 1)}
        >
          {tc("retry")}
        </Button>
      </div>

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
                  r{item.revisionNumber} · {item.type} ·{" "}
                  {typeof item.updatedAt === "string" ? item.updatedAt.slice(0, 10) : "—"}
                </span>
                {typeof item.reviewComment === "string" && item.reviewComment ? (
                  <span className="mt-1 block text-xs text-warning">{item.reviewComment}</span>
                ) : null}
              </span>
              <StatusBadge status={item.status} />
              <span className="flex flex-wrap gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void openPreview(item)}
                >
                  {t("preview")}
                </Button>
                {(item.status === "draft" || item.status === "changes_requested") && onEdit ? (
                  <Button type="button" variant="secondary" size="sm" onClick={() => onEdit(item)}>
                    {t("edit")}
                  </Button>
                ) : null}
                {item.status === "draft" || item.status === "changes_requested" ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      void act(item.id, () => submitContentForReview(item.id), t("submitted"))
                    }
                  >
                    {t("submit")}
                  </Button>
                ) : null}
                {item.status !== "published" && item.status !== "archived" ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      void act(item.id, () => archiveContentRevision(item.id), t("archived"))
                    }
                  >
                    {t("archive")}
                  </Button>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      )}

      {preview ? (
        <section
          aria-labelledby="cms-preview-title"
          className="space-y-3 rounded-2xl border border-border bg-surface px-4 py-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="cms-preview-title" className="font-display text-base font-extrabold text-ink">
              {preview.titleEn}
            </h3>
            <StatusBadge status={preview.status} />
          </div>
          <p className="text-xs font-semibold text-muted">
            {preview.type} · revision {preview.revisionNumber} · {String(preview.contentId)}
          </p>
          {typeof preview.descriptionEn === "string" && preview.descriptionEn ? (
            <p className="text-sm leading-6 text-ink-soft">{preview.descriptionEn}</p>
          ) : null}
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
          {previewUrl ? (
            preview.type === "video" ? (
              <video
                controls
                preload="metadata"
                src={previewUrl}
                className="max-h-80 w-full rounded-xl bg-black"
              />
            ) : (
              <p className="text-sm">
                <a
                  className="font-bold text-brand-strong hover:underline"
                  href={previewUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  {t("openFile")}
                </a>
              </p>
            )
          ) : null}
          {Array.isArray(preview.blocks)
            ? (preview.blocks as { type: string; text?: string }[]).map((block, i) =>
                block.type === "heading" ? (
                  <h4 key={i} className="font-display text-base font-bold text-ink">
                    {block.text}
                  </h4>
                ) : (
                  <p key={i} className="whitespace-pre-wrap text-sm leading-6 text-ink-soft">
                    {block.text}
                  </p>
                ),
              )
            : null}
          {previewKey ? (
            <div className="rounded-xl border border-border bg-surface-muted/50 px-3 py-2">
              <p className="text-xs font-bold uppercase tracking-wide text-muted">
                {t("answerKey")}
              </p>
              <pre className="mt-1 overflow-x-auto text-xs text-ink">
                {JSON.stringify(previewKey, null, 2)}
              </pre>
            </div>
          ) : null}
          {history.length > 1 ? (
            <p className="text-xs text-muted">
              {t("history")}: {history.map((h) => `r${h.revisionNumber} (${h.status})`).join(" · ")}
            </p>
          ) : null}
          <Button type="button" variant="secondary" size="sm" onClick={() => setPreview(null)}>
            {t("closePreview")}
          </Button>
        </section>
      ) : null}
    </div>
  );
}

