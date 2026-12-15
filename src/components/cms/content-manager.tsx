"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { AuthErrorAlert, AuthSuccessAlert } from "@/components/auth/auth-ui";
import { CurriculumCascade } from "./shared";
import { ContentForm } from "./content-form";
import { ContentLibrary } from "./content-library";
import {
  createContentRevision,
  getContentRevision,
  listContentRevisions,
  updateContentRevision,
  type ContentRevision,
} from "@/services/cms/cms-service";
import { accountErrorCode } from "@/services/cms/cms-service";

/**
 * Type-specific CMS manager used in admin + contributor workspaces.
 * Edit/duplicate fetch the FULL revision (+ answer key for questions)
 * before opening the form, so existing content hydrates correctly.
 * Optional preset context (from Curriculum Explorer) skips the cascade.
 */
export interface ContentManagerProps {
  readonly type: string;
  readonly initialCurriculumId?: string;
  readonly initialChapterId?: string | null;
  readonly initialTopicId?: string | null;
  readonly hideCascade?: boolean;
  readonly onSaved?: (revisionId: string) => void;
  readonly onAddToQuestionSet?: (revision: ContentRevision) => void;
}

export function ContentManager({ type, initialCurriculumId, initialChapterId, initialTopicId, hideCascade, onSaved, onAddToQuestionSet }: ContentManagerProps) {
  const t = useTranslations("auth.cms.form");
  const tc = useTranslations("auth.cms.common");
  const [editing, setEditing] = useState<ContentRevision | null>(null);
  const [duplicateOf, setDuplicateOf] = useState<ContentRevision | null>(null);
  const [answerKey, setAnswerKey] = useState<Record<string, unknown> | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [libraryKey, setLibraryKey] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const openForEdit = useCallback(async (item: ContentRevision) => {
    setError(null);
    try {
      const full = await getContentRevision(item.id);
      setEditing(full.revision);
      setDuplicateOf(null);
      setAnswerKey(full.answerKey);
      setShowForm(true);
    } catch {
      setError(tc("loadError"));
    }
  }, [tc]);

  const openForDuplicate = useCallback(async (item: ContentRevision) => {
    setError(null);
    try {
      const full = await getContentRevision(item.id);
      setEditing(null);
      setDuplicateOf(full.revision);
      setAnswerKey(full.answerKey);
      setShowForm(true);
    } catch {
      setError(tc("loadError"));
    }
  }, [tc]);

  function closeForm() {
    setShowForm(false);
    setEditing(null);
    setDuplicateOf(null);
    setAnswerKey(null);
  }

  return (
    <div className="space-y-5">
      <AuthErrorAlert message={error} />
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="md"
          onClick={() => {
            if (showForm) {
              closeForm();
            } else {
              setEditing(null);
              setDuplicateOf(null);
              setAnswerKey(null);
              setShowForm(true);
            }
          }}
        >
          {showForm ? t("hideForm") : t("newItem")}
        </Button>
      </div>
      {showForm ? (
        type === "question_set" ? (
          <QuestionSetForm
            revision={editing}
            onSaved={() => {
              closeForm();
              setLibraryKey((k) => k + 1);
              onSaved?.("");
            }}
          />
        ) : (
          <ContentForm
            type={type}
            revision={editing}
            duplicateOf={duplicateOf}
            answerKey={answerKey}
            initialCurriculumId={initialCurriculumId}
            initialChapterId={initialChapterId}
            initialTopicId={initialTopicId}
            hideCascade={hideCascade}
            onSaved={(revisionId) => {
              closeForm();
              setLibraryKey((k) => k + 1);
              onSaved?.(revisionId);
            }}
          />
        )
      ) : null}
      <ContentLibrary
        key={libraryKey}
        type={type}
        onEdit={(item) => void openForEdit(item)}
        onDuplicate={type === "question" ? (item) => void openForDuplicate(item) : undefined}
        onAddToQuestionSet={onAddToQuestionSet}
        initialCurriculumId={initialCurriculumId}
        initialChapterId={initialChapterId}
        initialTopicId={initialTopicId}
      />
    </div>
  );
}

function QuestionSetForm({ revision, onSaved }: { revision?: ContentRevision | null; onSaved: () => void }) {
  const t = useTranslations("auth.cms.form");
  const tc = useTranslations("auth.cms.common");
  const isEdit = Boolean(revision);
  const [curriculumId, setCurriculumId] = useState(revision?.curriculumId ?? "");
  const [chapterId, setChapterId] = useState<string | null>(revision?.chapterId ?? null);
  const [topicId, setTopicId] = useState<string | null>(revision?.topicId ?? null);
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
        const [approved, published] = await Promise.all([
          listContentRevisions({ type: "question", status: "approved", limit: 50 }),
          listContentRevisions({ type: "question", status: "published", limit: 50 }),
        ]);
        if (cancelled) return;
        const seen = new Set<string>();
        setCandidates(
          [...approved.items, ...published.items].filter((q) => {
            if (seen.has(q.id)) return false;
            seen.add(q.id);
            return true;
          }),
        );
      } catch {
        if (!cancelled) setError(tc("loadError"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tc]);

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

  async function handleSave() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const items = selectedOrder.map((questionRevisionId) => ({ questionRevisionId }));
      if (items.length === 0) throw new Error("no items");
      if (isEdit && revision) {
        await updateContentRevision({
          revisionId: revision.id,
          type: "question_set",
          curriculumId,
          chapterId,
          topicId,
          titleEn: titleEn.trim(),
          language: "en",
          ownershipDeclaration: ownership.trim(),
          questionItems: items,
        });
      } else {
        await createContentRevision({
          type: "question_set",
          curriculumId,
          chapterId,
          topicId,
          titleEn: titleEn.trim(),
          language: "en",
          ownershipDeclaration: ownership.trim(),
          questionItems: items,
        });
      }
      setNotice(tc("saved"));
      onSaved();
    } catch (caught) {
      const code = accountErrorCode(caught);
      const message = caught instanceof Error ? caught.message : "";
      setError(
        message && message.length < 240 && !message.startsWith("FirebaseError")
          ? message
          : code === "invalid-argument" || code === "failed-precondition"
            ? t("serverValidation")
            : tc("loadError"),
      );
    } finally {
      setBusy(false);
    }
  }

  const visibleCandidates = search.trim()
    ? candidates.filter((q) => (q.titleEn ?? "").toLowerCase().includes(search.trim().toLowerCase()))
    : candidates;
  const selectedCandidates = selectedOrder
    .map((id) => candidates.find((c) => c.id === id))
    .filter((c): c is ContentRevision => Boolean(c));

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-surface px-4 py-4">
      <AuthErrorAlert message={error} />
      <AuthSuccessAlert message={notice} />
      <CurriculumCascade
        curriculumId={curriculumId}
        chapterId={chapterId}
        topicId={topicId}
        onCurriculum={setCurriculumId}
        onChapter={setChapterId}
        onTopic={setTopicId}
        required
      />
      <label className="block text-sm font-semibold text-ink-soft">
        {t("titleEn")}
        <input
          className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink"
          value={titleEn}
          onChange={(e) => setTitleEn(e.target.value)}
        />
      </label>
      <label className="block text-sm font-semibold text-ink-soft">
        {tc("search")}
        <input
          className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      {selectedCandidates.length > 0 ? (
        <div className="space-y-1">
          <p className="text-sm font-bold text-ink">{t("pickQuestions")} ({selectedCandidates.length})</p>
          <ol className="space-y-1">
            {selectedCandidates.map((q, i) => (
              <li key={q.id} className="flex items-center gap-2 rounded-lg bg-surface-muted/60 px-3 py-2 text-sm font-semibold text-ink">
                <span className="flex-1 truncate">{i + 1}. {q.titleEn}</span>
                <Button type="button" variant="ghost" size="sm" disabled={i === 0} onClick={() => move(q.id, "up")} aria-label={`Move ${q.titleEn} up`}>↑</Button>
                <Button type="button" variant="ghost" size="sm" disabled={i === selectedCandidates.length - 1} onClick={() => move(q.id, "down")} aria-label={`Move ${q.titleEn} down`}>↓</Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => toggle(q.id, false)}>×</Button>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
      <div className="space-y-1">
        <p className="text-sm font-bold text-ink">{t("pickQuestions")}</p>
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
              {q.titleEn} ({q.status})
            </label>
          ))
        )}
      </div>
      <label className="block text-sm font-semibold text-ink-soft">
        {t("ownershipDeclaration")}
        <textarea
          rows={3}
          className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink"
          value={ownership}
          onChange={(e) => setOwnership(e.target.value)}
        />
      </label>
      <Button
        type="button"
        disabled={busy || !curriculumId || !titleEn.trim() || !ownership.trim()}
        onClick={() => void handleSave()}
      >
        {tc("saveDraft")}
      </Button>
    </div>
  );
}
