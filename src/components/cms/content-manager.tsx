"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { AuthErrorAlert, AuthSuccessAlert } from "@/components/auth/auth-ui";
import { CurriculumCascade } from "./shared";
import { ContentForm } from "./content-form";
import { ContentLibrary } from "./content-library";
import {
  createContentRevision,
  listContentRevisions,
  type ContentRevision,
} from "@/services/cms/cms-service";

/**
 * Type-specific CMS manager used in admin + contributor workspaces:
 * create/edit form on top, scoped library below. Question sets get a
 * dedicated picker (references to approved/published question revisions).
 */
export function ContentManager({ type }: { type: string }) {
  const t = useTranslations("auth.cms.form");
  const [editing, setEditing] = useState<ContentRevision | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [libraryKey, setLibraryKey] = useState(0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="md"
          onClick={() => {
            setEditing(null);
            setShowForm((v) => !v);
          }}
        >
          {showForm ? t("hideForm") : t("newItem")}
        </Button>
      </div>
      {showForm ? (
        type === "question_set" ? (
          <QuestionSetForm
            onSaved={() => {
              setShowForm(false);
              setLibraryKey((k) => k + 1);
            }}
          />
        ) : (
          <ContentForm
            type={type}
            revision={editing}
            onSaved={() => {
              setShowForm(false);
              setEditing(null);
              setLibraryKey((k) => k + 1);
            }}
          />
        )
      ) : null}
      <ContentLibrary
        key={libraryKey}
        type={type}
        onEdit={(revision) => {
          setEditing(revision);
          setShowForm(true);
        }}
      />
    </div>
  );
}

function QuestionSetForm({ onSaved }: { onSaved: () => void }) {
  const t = useTranslations("auth.cms.form");
  const tc = useTranslations("auth.cms.common");
  const [curriculumId, setCurriculumId] = useState("");
  const [chapterId, setChapterId] = useState<string | null>(null);
  const [topicId, setTopicId] = useState<string | null>(null);
  const [titleEn, setTitleEn] = useState("");
  const [ownership, setOwnership] = useState("");
  const [candidates, setCandidates] = useState<readonly ContentRevision[]>([]);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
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

  async function handleSave() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const items = Object.entries(selected)
        .filter(([, v]) => v)
        .map(([questionRevisionId]) => ({ questionRevisionId }));
      if (items.length === 0) throw new Error("no items");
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
      setNotice(tc("saved"));
      onSaved();
    } catch {
      setError(tc("loadError"));
    } finally {
      setBusy(false);
    }
  }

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
      <div className="space-y-1">
        <p className="text-sm font-bold text-ink">{t("pickQuestions")}</p>
        {candidates.length === 0 ? (
          <p className="text-sm text-muted">{t("noApprovedQuestions")}</p>
        ) : (
          candidates.map((q) => (
            <label
              key={q.id}
              className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-ink-soft"
            >
              <input
                type="checkbox"
                checked={Boolean(selected[q.id])}
                onChange={(e) => setSelected((prev) => ({ ...prev, [q.id]: e.target.checked }))}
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
