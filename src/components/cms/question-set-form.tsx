"use client";

import {
  EditionStatus,
  editorField,
  initialDraft,
  publishLabel,
  saveContent,
  useDraftWarning,
  usePublishingAccess,
} from "./editor-tools";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { AuthErrorAlert, AuthSuccessAlert } from "@/components/auth/auth-ui";
import { CurriculumCascade } from "./shared";
import {
  publishRevision,
  listContentRevisions,
  type ContentRevision,
} from "@/services/cms/cms-service";
import { useCmsError } from "./use-cms-error";
import { collectPages } from "@/components/admin/curriculum-explorer-utils";

export function QuestionSetForm({
  revision,
  duplicate,
  onSaved,
}: {
  duplicate?: boolean;
  revision?: ContentRevision | null;
  onSaved: (id: string, published?: boolean) => void;
}) {
  const t = useTranslations("auth.cms.form");
  const tc = useTranslations("auth.cms.common");
  const b = useTranslations("auth.cms.builder");
  const isEdit = Boolean(revision) && !duplicate;
  const errorText = useCmsError();
  const request = useRef<string | null>(null),
    saving = useRef(false);
  const [pointer, setPointer] = useState(() => initialDraft(isEdit ? revision : null));
  const access = usePublishingAccess(),
    d = useTranslations("auth.cms.direct");
  const [meta, setMeta] = useState({
    titleHi: revision?.titleHi ?? "",
    descriptionEn: String(revision?.descriptionEn ?? ""),
    descriptionHi: String(revision?.descriptionHi ?? ""),
    tags: Array.isArray(revision?.tags) ? revision.tags.join(", ") : "",
    language: revision?.language ?? "en",
    difficulty: String(revision?.difficulty ?? ""),
    summary: revision?.status === "draft" ? (revision.changeSummary ?? "") : "",
  });
  const [marks, setMarks] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      (Array.isArray(revision?.questionItems) ? revision.questionItems : []).map((q) => [
        q.questionRevisionId,
        String(q.marks ?? ""),
      ]),
    ),
  );
  const [savedAt, setSavedAt] = useState("");
  const [curriculumId, setCurriculumId] = useState(revision?.curriculumId ?? "");
  const [chapterId, setChapterId] = useState<string | null>(revision?.chapterId ?? null);
  const [topicId, setTopicId] = useState<string | null>(revision?.topicId ?? null);
  const root = useRef<HTMLDivElement>(null);
  const [subjectId, setSubjectId] = useState(String(revision?.subjectId ?? ""));
  const [titleEn, setTitleEn] = useState(revision?.titleEn ?? "");
  const [ownership, setOwnership] = useState(
    typeof revision?.ownershipDeclaration === "string" ? revision.ownershipDeclaration : "",
  );
  const [candidates, setCandidates] = useState<readonly ContentRevision[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<string[]>(() => {
    const items = revision?.questionItems;
    if (!Array.isArray(items)) return [];
    return items
      .map((it) => (it as { questionRevisionId?: unknown }).questionRevisionId)
      .filter((v): v is string => typeof v === "string");
  });
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const published = await collectPages((cursor) =>
          listContentRevisions({
            type: "question",
            status: "published",
            limit: 50,
            ...(cursor ? { cursor } : {}),
          }),
        );
        if (!cancelled) setCandidates(published);
      } catch (caught) {
        if (!cancelled) setError(errorText(caught));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [errorText]);

  function toggle(id: string, checked: boolean) {
    setSelectedOrder((prev) =>
      checked ? [...prev.filter((x) => x !== id), id] : prev.filter((x) => x !== id),
    );
  }

  function move(id: string, direction: "up" | "down") {
    setSelectedOrder((prev) => {
      const index = prev.indexOf(id);
      const target = direction === "up" ? index - 1 : index + 1;
      if (index === -1 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target]!, next[index]!];
      return next;
    });
  }

  const payload = {
    curriculumId,
    subjectId: subjectId || undefined,
    chapterId,
    topicId,
    type: "question_set",
    titleEn,
    ownershipDeclaration: ownership,
    ...meta,
    changeSummary: meta.summary,
    tags: meta.tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean),
    difficulty: meta.difficulty || undefined,
    questionItems: selectedOrder.map((questionRevisionId) => ({
      questionRevisionId,
      ...(marks[questionRevisionId] ? { marksOverride: Number(marks[questionRevisionId]) } : {}),
    })),
  };
  const body = JSON.stringify(payload);
  const [saved, setSaved] = useState(body);
  useDraftWarning(saved !== body);
  async function handleSave(publish = false) {
    if (saving.current) return;
    if (
      !curriculumId ||
      !titleEn.trim() ||
      (publish && (!selectedOrder.length || ownership.trim().length < 10))
    ) {
      setError(t("setRequired"));
      root.current?.scrollIntoView();
      return;
    }
    if (publish && selectedOrder.some((id) => !scoped.some((q) => q.id === id))) {
      setError(d("questionMissing"));
      root.current?.scrollIntoView();
      return;
    }
    if (publish && !window.confirm(d("confirm"))) return;
    setBusy(true);
    saving.current = true;
    setError(null);
    try {
      request.current ??= crypto.randomUUID();
      const next = await saveContent(pointer, payload, request.current);
      request.current = null;
      setPointer(next);
      setSavedAt(new Date().toISOString());
      setSaved(body);
      if (publish) await publishRevision(next.revisionId, next.version);
      setNotice(publish ? d("publish") + " ✓" : tc("saved"));
      onSaved(next.revisionId, publish);
    } catch (error) {
      setError(errorText(error));
      root.current?.scrollIntoView();
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  const scoped = candidates.filter(
    (q) =>
      q.curriculumId === curriculumId && (!subjectId || !q.subjectId || q.subjectId === subjectId),
  );
  const visibleCandidates = search.trim()
    ? scoped.filter((q) => (q.titleEn ?? "").toLowerCase().includes(search.trim().toLowerCase()))
    : scoped;
  const selectedCandidates = selectedOrder.map(
    (id) => scoped.find((c) => c.id === id) ?? { id, titleEn: d("questionMissing") },
  );

  return (
    <div ref={root} className="space-y-4 rounded-2xl border border-border bg-surface px-4 py-4">
      <fieldset disabled={busy} className="min-w-0 space-y-3">
        <EditionStatus
          revision={isEdit ? revision : null}
          dirty={saved !== body}
          savedAt={savedAt || null}
        />
        <AuthErrorAlert message={error || access.error} />
        <AuthSuccessAlert message={notice} />
        <CurriculumCascade
          curriculumId={curriculumId}
          chapterId={chapterId}
          topicId={topicId}
          locked={!!pointer.revisionId}
          subjectId={subjectId}
          onSubject={setSubjectId}
          onCurriculum={(id) => {
            setCurriculumId(id);
            setSelectedOrder([]);
          }}
          onChapter={setChapterId}
          onTopic={setTopicId}
          required
        />
        <label className="block text-sm font-semibold text-ink-soft">
          {t("titleEn")} *
          <input
            required
            maxLength={300}
            name="title"
            className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink"
            value={titleEn}
            onChange={(e) => setTitleEn(e.target.value)}
          />
        </label>
        <details className="space-y-3">
          <summary className="cursor-pointer text-sm font-semibold">
            {t("advancedSettings")}
          </summary>
          {(["titleHi", "descriptionEn", "descriptionHi", "tags", "summary"] as const).map(
            (key) => (
              <label key={key}>
                {key === "titleHi" || key === "descriptionEn"
                  ? t(key)
                  : d(key === "descriptionHi" ? "descHi" : key)}
                <input
                  className={editorField}
                  value={meta[key]}
                  onChange={(e) => setMeta({ ...meta, [key]: e.target.value })}
                />
              </label>
            ),
          )}
          <label>
            {t("language")}
            <select
              className={editorField}
              value={meta.language}
              onChange={(e) => setMeta({ ...meta, language: e.target.value })}
            >
              {["en", "hi", "mr", "gu"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            {t("difficulty")}
            <select
              className={editorField}
              value={meta.difficulty}
              onChange={(e) => setMeta({ ...meta, difficulty: e.target.value })}
            >
              <option value="">{t("difficultyNone")}</option>
              <option value="foundation">{t("diffFoundation")}</option>
              <option value="intermediate">{t("diffIntermediate")}</option>
              <option value="advanced">{t("diffAdvanced")}</option>
            </select>
          </label>
        </details>
        <label className="block text-sm font-semibold text-ink-soft">
          {tc("search")}
          <input
            name="search"
            className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        {selectedCandidates.length > 0 ? (
          <div className="space-y-1">
            <p className="text-sm font-bold text-ink">
              {t("pickQuestions")} * ({selectedCandidates.length})
            </p>
            <ol className="space-y-1">
              {selectedCandidates.map((q, i) => (
                <li
                  key={q.id}
                  className="flex flex-wrap items-center gap-2 rounded-lg bg-surface-muted/60 px-3 py-2 text-sm font-semibold text-ink"
                >
                  <span className="flex-1 truncate">
                    {i + 1}. {q.titleEn}
                  </span>
                  <input
                    className="w-16 rounded border border-border p-1"
                    aria-label={t("marks")}
                    type="number"
                    min={0}
                    max={1000}
                    value={marks[q.id] ?? ""}
                    onChange={(e) => setMarks({ ...marks, [q.id]: e.target.value })}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={i === 0}
                    onClick={() => move(q.id, "up")}
                    aria-label={b("up") + " · " + q.titleEn}
                  >
                    ↑
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={i === selectedCandidates.length - 1}
                    onClick={() => move(q.id, "down")}
                    aria-label={b("down") + " · " + q.titleEn}
                  >
                    ↓
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => toggle(q.id, false)}
                  >
                    ×
                  </Button>
                </li>
              ))}
            </ol>
          </div>
        ) : null}
        <div className="space-y-1">
          <p className="text-sm font-bold text-ink">{t("pickQuestions")} *</p>
          {visibleCandidates.length === 0 ? (
            <p className="text-sm text-muted">{t("noApprovedQuestions")}</p>
          ) : (
            visibleCandidates.map((q) => (
              <label
                key={q.id}
                className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-ink-soft"
              >
                <input
                  type="checkbox"
                  checked={selectedOrder.includes(q.id)}
                  onChange={(e) => toggle(q.id, e.target.checked)}
                  className="size-4 accent-brand"
                />
                {q.titleEn}
              </label>
            ))
          )}
        </div>
        <label className="block text-sm font-semibold text-ink-soft">
          {t("ownershipDeclaration")} *
          <textarea
            required
            maxLength={1000}
            minLength={10}
            placeholder={t("ownershipHint")}
            rows={3}
            className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink"
            value={ownership}
            onChange={(e) => setOwnership(e.target.value)}
          />
        </label>
        <details>
          <summary className="cursor-pointer text-sm font-semibold">{t("previewTitle")}</summary>
          <h3>{titleEn}</h3>
          <ol>
            {selectedCandidates.map((q, i) => (
              <li key={q.id}>
                {i + 1}. {q.titleEn} {marks[q.id]}
              </li>
            ))}
          </ol>
        </details>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            type="button"
            disabled={busy}
            onClick={() => void handleSave()}
          >
            {d("save")}
          </Button>
          {(isEdit ? revision?.canPublish : access.canPublish) && (
            <Button onClick={() => void handleSave(true)}>
              {d(publishLabel(isEdit ? revision : null))}
            </Button>
          )}
        </div>
      </fieldset>
    </div>
  );
}
