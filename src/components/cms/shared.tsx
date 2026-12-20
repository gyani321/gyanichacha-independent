"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { AuthErrorAlert } from "@/components/auth/auth-ui";
import { listCurricula, type CurriculumRecord } from "@/services/accounts/curriculum-service";
import {
  listChapters,
  listTopics,
  type ChapterRecord,
  type TopicRecord,
} from "@/services/cms/cms-service";
import { startCmsUpload, type UploadHandle } from "@/services/cms/upload-service";
import { collectPages } from "@/components/admin/curriculum-explorer-utils";
import { getFirebaseCapabilities } from "@/lib/firebase/capabilities";
import { getFirebaseEnvRecord } from "@/lib/firebase/config";
import { cn } from "@/lib/utils";

/**
 * Shared CMS UI pieces (Phase 5C–5I): cascading curriculum/chapter/topic
 * selectors, resumable upload field, workflow status badge, notifications.
 * All authorization remains server-side; these controls only collect input.
 */

export interface LessonBlockData {
  readonly type: string;
  readonly text?: string;
  readonly level?: number;
  readonly items?: readonly string[];
  readonly rows?: readonly (readonly string[])[];
  readonly href?: string;
}

/**
 * Safe student-style rendering of structured lesson blocks (Phase 5J.4).
 * Blocks are plain validated data rendered as React text — never HTML —
 * so no sanitizer is needed and no script/HTML injection is possible.
 * Links render only for http(s) hrefs (also enforced server-side).
 */
export function LessonBlocks({ blocks }: { blocks: unknown }) {
  if (!Array.isArray(blocks)) return null;
  return (
    <div className="space-y-3">
      {blocks.map((raw, i) => {
        const block = raw as LessonBlockData;
        if (!block || typeof block !== "object") return null;
        switch (block.type) {
          case "heading":
            return block.level === 3 ? (
              <h5 key={i} className="font-display text-base font-bold text-ink">
                {block.text}
              </h5>
            ) : (
              <h4 key={i} className="font-display text-lg font-extrabold text-ink">
                {block.text}
              </h4>
            );
          case "quote":
            return (
              <blockquote
                key={i}
                className="border-l-4 border-brand/40 pl-3 text-sm leading-6 text-ink-soft italic"
              >
                {block.text}
              </blockquote>
            );
          case "code":
            return (
              <pre
                key={i}
                className="overflow-x-auto rounded-xl bg-surface-muted px-3 py-2 font-mono text-xs leading-5 text-ink"
              >
                {block.text}
              </pre>
            );
          case "math":
            return (
              <p key={i} className="text-center font-mono text-base font-semibold text-ink">
                {block.text}
              </p>
            );
          case "list":
            return (
              <ul key={i} className="list-disc space-y-1 pl-5 text-sm leading-6 text-ink-soft">
                {(block.items ?? []).map((item, j) => (
                  <li key={j}>{item}</li>
                ))}
              </ul>
            );
          case "table":
            return (
              <div key={i} className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <tbody>
                    {(block.rows ?? []).map((row, r) => (
                      <tr key={r} className="border-b border-border">
                        {row.map((cell, c) => (
                          <td key={c} className="px-2 py-1.5 text-ink-soft">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case "link":
            return block.href && /^https?:\/\//i.test(block.href) ? (
              <p key={i} className="text-sm">
                <a
                  className="font-bold text-brand-strong hover:underline"
                  href={block.href}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  {block.text || block.href}
                </a>
              </p>
            ) : null;
          default:
            return block.text ? (
              <p key={i} className="whitespace-pre-wrap text-sm leading-6 text-ink-soft">
                {block.text}
              </p>
            ) : null;
        }
      })}
    </div>
  );
}

export function SetPreview({ items }: { items: unknown }) {
  const t = useTranslations("auth.cms.builder");
  if (!Array.isArray(items)) return null;
  return (
    <ol className="list-inside list-decimal space-y-1 break-words text-sm">
      {items.map((entry, i) => (
        <li key={i}>
          {String(entry.questionRevisionId)} · {t("itemMarks", { marks: Number(entry.marks ?? 0) })}
        </li>
      ))}
    </ol>
  );
}

export function StatusBadge({ status }: { status: string | null | undefined }) {
  const t = useTranslations("auth.cms.status");
  const variant =
    status === "published" || status === "approved"
      ? "success"
      : status === "submitted" || status === "under_review" || status === "pending"
        ? "warning"
        : status === "rejected" || status === "suspended" || status === "archived"
          ? "danger"
          : status === "changes_requested"
            ? "warning"
            : "neutral";
  return <Badge variant={variant}>{status && t.has(status) ? t(status) : (status ?? "—")}</Badge>;
}

interface CascadeProps {
  locked?: boolean;lockSubject?:boolean;
  subjectId?: string;
  onSubject?: (id: string) => void;
  curriculumId: string;
  chapterId: string | null;
  topicId: string | null;
  onCurriculum: (id: string) => void;
  onChapter: (id: string | null) => void;
  onTopic: (id: string | null) => void;
  required?: boolean;
}

export function CurriculumCascade(props: CascadeProps) {
  const t = useTranslations("auth.cms.common");
  const [curricula, setCurricula] = useState<readonly CurriculumRecord[]>([]);
  const [chapters, setChapters] = useState<readonly ChapterRecord[]>([]);
  const [topics, setTopics] = useState<readonly TopicRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const curr = await collectPages((cursor) =>
          listCurricula({ limit: 50, ...(cursor ? { cursor } : {}) }).then((r) => ({
            items: r.curricula,
            nextCursor: r.nextCursor,
          })),
        );
        if (!cancelled) {
          setCurricula(curr);
          setError(null);
        }
      } catch {
        if (!cancelled) setError(t("loadError"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [t, reloadKey]);

  useEffect(() => {
    if (!props.curriculumId) {
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const items = await collectPages((cursor) =>
          listChapters({
            curriculumId: props.curriculumId,
            limit: 50,
            ...(cursor ? { cursor } : {}),
          }),
        );
        if (!cancelled) setChapters(items);
      } catch {
        if (!cancelled) setError(t("loadError"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [props.curriculumId, t, reloadKey]);

  useEffect(() => {
    const chapterId = props.chapterId;
    if (!chapterId) {
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const items = await collectPages((cursor) =>
          listTopics({ chapterId, limit: 50, ...(cursor ? { cursor } : {}) }),
        );
        if (!cancelled) setTopics(items);
      } catch {
        if (!cancelled) setError(t("loadError"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [props.chapterId, t, reloadKey]);

  const selectClass =
    "min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm font-semibold text-ink";
  return (
    <div className="grid min-w-0 gap-4 md:grid-cols-2">
      <AuthErrorAlert message={error} />
      {error ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setReloadKey((k) => k + 1)}
        >
          {t("retry")}
        </Button>
      ) : null}
      <label className="block text-sm font-semibold text-ink-soft">
        {t("curriculum")}
        {props.required ? " *" : ""}
        <select
          className={cn(selectClass, "mt-1")}
          disabled={props.locked}
          value={props.curriculumId}
          required={props.required}
          onChange={(e) => {
            props.onCurriculum(e.target.value);
            props.onSubject?.("");
            props.onChapter(null);
            props.onTopic(null);
          }}
        >
          <option value="">{t("selectCurriculum")}</option>
          {curricula.map((c) => (
            <option key={c.id} value={c.id}>
              {c.titleEn ?? c.id} ({t("classLabel", { grade: c.grade ?? "—" })})
            </option>
          ))}
        </select>
      </label>
      {props.onSubject && (
        <label className="block text-sm font-semibold text-ink-soft">
          {t("subject")}
          <select
            className={cn(selectClass, "mt-1")}
            disabled={!props.curriculumId||props.lockSubject}
            value={props.subjectId ?? ""}
            onChange={(e) => {
              props.onSubject?.(e.target.value);
              props.onChapter(null);
              props.onTopic(null);
            }}
          >
            <option value="">{t("fromChapter")}</option>
            {curricula
              .find((c) => c.id === props.curriculumId)
              ?.subjectIds?.map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))}
          </select>
        </label>
      )}
      <label className="block text-sm font-semibold text-ink-soft">
        {t("chapter")}
        <select
          className={cn(selectClass, "mt-1")}
          value={props.chapterId ?? ""}
          disabled={!props.curriculumId}
          onChange={(e) => {
            props.onChapter(e.target.value || null);
            const subject = chapters.find((c) => c.id === e.target.value)?.subjectId;
            if (subject) props.onSubject?.(subject);
            props.onTopic(null);
          }}
        >
          <option value="">{t("noChapter")}</option>
          {chapters
            .filter(
              (c) =>
                c.curriculumId === props.curriculumId &&
                (!props.subjectId || !c.subjectId || c.subjectId === props.subjectId),
            )
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.chapterNumber != null ? c.chapterNumber + ". " : ""}
                {c.titleEn ?? c.id}
              </option>
            ))}
        </select>
      </label>
      <label className="block text-sm font-semibold text-ink-soft">
        {t("topic")}
        <select
          className={cn(selectClass, "mt-1")}
          value={props.topicId ?? ""}
          disabled={!props.chapterId}
          onChange={(e) => props.onTopic(e.target.value || null)}
        >
          <option value="">{t("noTopic")}</option>
          {topics
            .filter((tp) => tp.chapterId === props.chapterId)
            .map((tp) => (
              <option key={tp.id} value={tp.id}>
                {tp.order != null ? tp.order + ". " : ""}
                {tp.titleEn ?? tp.id}
              </option>
            ))}
        </select>
      </label>
    </div>
  );
}

interface UploadFieldProps {
  label: string;
  accept: string;
  onUploaded: (assetId: string) => void;
  disabled?: boolean;
}

export function UploadField({ label, accept, onUploaded, disabled }: UploadFieldProps) {
  const t = useTranslations("auth.cms.common");
  const storageAvailable = getFirebaseCapabilities(getFirebaseEnvRecord()).storage;
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const handleRef = useRef<UploadHandle | null>(null);

  const onFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      setError(null);
      setDone(false);
      setProgress(0);
      try {
        const upload = await startCmsUpload(file, (p) => setProgress(p.percent));
        handleRef.current = upload;
        const result = await upload.done;
        if (result.status !== "verified") {
          setError(t("uploadRejected"));
          setProgress(null);
          return;
        }
        setDone(true);
        onUploaded(result.assetId);
      } catch {
        setError(t("uploadFailed"));
      } finally {
        setProgress(null);
        handleRef.current = null;
      }
    },
    [onUploaded, t],
  );

  if (!storageAvailable) {
    return (
      <div className="space-y-1">
        <span className="text-sm font-semibold text-ink-soft">{label}</span>
        <p
          role="note"
          className="rounded-lg bg-surface-muted px-3 py-2 text-xs leading-5 text-muted"
        >
          {t("uploadSparkNote")}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <span className="text-sm font-semibold text-ink-soft">{label}</span>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="file"
          accept={accept}
          disabled={disabled || progress !== null}
          className="min-h-11 text-sm text-ink"
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
        {progress !== null ? (
          <>
            <span className="text-sm font-semibold text-muted" role="status">
              {progress}%
            </span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => handleRef.current?.cancel()}
            >
              {t("cancelUpload")}
            </Button>
          </>
        ) : null}
        {done ? (
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-success">
            <Icon name="check" size={16} /> {t("uploadVerified")}
          </span>
        ) : null}
      </div>
      <AuthErrorAlert message={error} />
    </div>
  );
}
