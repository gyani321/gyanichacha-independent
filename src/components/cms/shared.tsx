"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { AuthErrorAlert } from "@/components/auth/auth-ui";
import {
  listCurricula,
  listSubjects,
  type CurriculumRecord,
} from "@/services/accounts/curriculum-service";
import {
  listChapters,
  listTopics,
  type ChapterRecord,
  type TopicRecord,
} from "@/services/cms/cms-service";
import { startCmsUpload, type UploadHandle } from "@/services/cms/upload-service";
import { cn } from "@/lib/utils";

/**
 * Shared CMS UI pieces (Phase 5C–5I): cascading curriculum/chapter/topic
 * selectors, resumable upload field, workflow status badge, notifications.
 * All authorization remains server-side; these controls only collect input.
 */

export function StatusBadge({ status }: { status: string | null | undefined }) {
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
  return <Badge variant={variant}>{status ?? "—"}</Badge>;
}

interface CascadeProps {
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

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [curr, subjects] = await Promise.all([
          listCurricula({ limit: 50 }),
          listSubjects({ limit: 50 }).catch(() => ({ items: [] as never[] })),
        ]);
        if (cancelled) return;
        void subjects;
        setCurricula(curr.curricula ?? []);
      } catch {
        if (!cancelled) setError(t("loadError"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [t]);

  useEffect(() => {
    if (!props.curriculumId) {
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const result = await listChapters({ curriculumId: props.curriculumId, limit: 50 });
        if (!cancelled) setChapters(result.items);
      } catch {
        if (!cancelled) setError(t("loadError"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [props.curriculumId, t]);

  useEffect(() => {
    const chapterId = props.chapterId;
    if (!chapterId) {
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const result = await listTopics({ chapterId, limit: 50 });
        if (!cancelled) setTopics(result.items);
      } catch {
        if (!cancelled) setError(t("loadError"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [props.chapterId, t]);

  const selectClass =
    "min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm font-semibold text-ink";
  return (
    <div className="space-y-3">
      <AuthErrorAlert message={error} />
      <label className="block text-sm font-semibold text-ink-soft">
        {t("curriculum")}
        <select
          className={cn(selectClass, "mt-1")}
          value={props.curriculumId}
          required={props.required}
          onChange={(e) => {
            props.onCurriculum(e.target.value);
            props.onChapter(null);
            props.onTopic(null);
          }}
        >
          <option value="">{t("selectCurriculum")}</option>
          {curricula.map((c) => (
            <option key={c.id} value={c.id}>
              {c.titleEn ?? c.id} (Class {c.grade ?? "—"})
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm font-semibold text-ink-soft">
        {t("chapter")}
        <select
          className={cn(selectClass, "mt-1")}
          value={props.chapterId ?? ""}
          disabled={!props.curriculumId}
          onChange={(e) => {
            props.onChapter(e.target.value || null);
            props.onTopic(null);
          }}
        >
          <option value="">{t("noChapter")}</option>
          {chapters
            .filter((c) => c.curriculumId === props.curriculumId)
            .map((c) => (
            <option key={c.id} value={c.id}>
              {c.chapterNumber ?? ""}. {c.titleEn ?? c.id}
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
              {tp.order ?? ""}. {tp.titleEn ?? tp.id}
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
