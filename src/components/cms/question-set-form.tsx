"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { AuthErrorAlert, AuthSuccessAlert } from "@/components/auth/auth-ui";
import { CurriculumCascade } from "./shared";
import {
  createContentRevision,
  listContentRevisions,
  updateContentRevision,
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
  onSaved: () => void;
}) {
  const t = useTranslations("auth.cms.form");
  const tc = useTranslations("auth.cms.common");
  const isEdit = Boolean(revision) && !duplicate;
  const errorText = useCmsError();
  const [requestId] = useState(() => crypto.randomUUID());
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
        const [approved, published] = await Promise.all([
          collectPages((cursor) =>
            listContentRevisions({
              type: "question",
              status: "approved",
              limit: 50,
              ...(cursor ? { cursor } : {}),
            }),
          ),
          collectPages((cursor) =>
            listContentRevisions({
              type: "question",
              status: "published",
              limit: 50,
              ...(cursor ? { cursor } : {}),
            }),
          ),
        ]);
        if (cancelled) return;
        const seen = new Set<string>();
        setCandidates(
          [...approved, ...published].filter((q) => {
            if (seen.has(q.id)) return false;
            seen.add(q.id);
            return true;
          }),
        );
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

  async function handleSave() {
    if (busy) return;
    if (!curriculumId || !titleEn.trim() || ownership.trim().length < 10 || !selectedOrder.length) {
      setError(t("setRequired"));
      root.current
        ?.querySelector<HTMLElement>(
          !curriculumId
            ? "select"
            : !titleEn.trim()
              ? "[name=title]"
              : !selectedOrder.length
                ? "[type=checkbox], [name=search]"
                : "textarea",
        )
        ?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const items = selectedOrder.map((questionRevisionId) => {
        const previous = Array.isArray(revision?.questionItems)
          ? revision.questionItems.find((q) => q.questionRevisionId === questionRevisionId)
          : null;
        return {
          questionRevisionId,
          ...(typeof previous?.marks === "number" ? { marksOverride: previous.marks } : {}),
        };
      });
      if (items.length === 0) throw new Error("no items");
      if (isEdit && revision) {
        await updateContentRevision({
          revisionId: revision.id,
          type: "question_set",
          curriculumId,
          subjectId: subjectId || undefined,
          chapterId,
          topicId,
          titleEn: titleEn.trim(),
          language: revision?.language ?? "en",
          ownershipDeclaration: ownership.trim(),
          questionItems: items,
        });
      } else {
        await createContentRevision({
          requestId,
          type: "question_set",
          curriculumId,
          subjectId: subjectId || undefined,
          chapterId,
          topicId,
          titleEn: titleEn.trim(),
          language: revision?.language ?? "en",
          ownershipDeclaration: ownership.trim(),
          questionItems: items,
        });
      }
      setNotice(tc("saved"));
      onSaved();
    } catch (caught) {
      setError(errorText(caught));
    } finally {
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
  const selectedCandidates = selectedOrder
    .map((id) => candidates.find((c) => c.id === id))
    .filter((c): c is ContentRevision => Boolean(c));

  return (
    <div ref={root} className="space-y-4 rounded-2xl border border-border bg-surface px-4 py-4">
      <AuthErrorAlert message={error} />
      <AuthSuccessAlert message={notice} />
      <CurriculumCascade
        curriculumId={curriculumId}
        chapterId={chapterId}
        topicId={topicId}
        locked={isEdit}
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
                className="flex items-center gap-2 rounded-lg bg-surface-muted/60 px-3 py-2 text-sm font-semibold text-ink"
              >
                <span className="flex-1 truncate">
                  {i + 1}. {q.titleEn}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={i === 0}
                  onClick={() => move(q.id, "up")}
                  aria-label={`Move ${q.titleEn} up`}
                >
                  ↑
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={i === selectedCandidates.length - 1}
                  onClick={() => move(q.id, "down")}
                  aria-label={`Move ${q.titleEn} down`}
                >
                  ↓
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => toggle(q.id, false)}>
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
              {q.titleEn} ({q.status})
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
      <Button type="button" disabled={busy} onClick={() => void handleSave()}>
        {tc("saveDraft")}
      </Button>
    </div>
  );
}
