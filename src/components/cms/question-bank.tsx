"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { AuthErrorAlert, AuthSuccessAlert } from "@/components/auth/auth-ui";
import { PageHeader, EmptyState } from "@/components/admin/admin-ui";
import { ContentManager } from "./content-manager";
import {
  getContentRevision,
  listContentRevisions,
  updateContentRevision,
  type ContentRevision,
} from "@/services/cms/cms-service";
import { useCmsError } from "./use-cms-error";
import { cn } from "@/lib/utils";

/**
 * Question Bank workspace (Phase 5J.4): Questions and Question Sets in one
 * place with tabs. Creating/editing/duplicating questions reuses
 * ContentManager (full edit hydration incl. answer keys for authorized
 * roles). "Add to set" appends an approved/published question to an
 * existing draft set — the server re-validates eligibility on save.
 */
export function QuestionBank({ initialTab }: { initialTab?: string }) {
  const t = useTranslations("auth.cms.questionBank");
  const [tab, setTab] = useState<"questions" | "sets">(
    initialTab === "sets" ? "sets" : "questions",
  );
  const [addTarget, setAddTarget] = useState<ContentRevision | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <div className="space-y-5">
      <PageHeader title={t("title")} description={t("intro")} />
      <AuthSuccessAlert message={notice} />
      <div className="flex flex-wrap gap-2" role="tablist" aria-label={t("title")}>
        {(
          [
            ["questions", t("tabQuestions")],
            ["sets", t("tabSets")],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            data-leave-editor=""
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              "min-h-10 rounded-full border px-4 text-sm font-bold",
              tab === id
                ? "border-brand bg-brand text-on-brand"
                : "border-border bg-surface text-ink hover:bg-surface-muted",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {addTarget ? (
        <AddToSetPanel
          question={addTarget}
          onClose={() => setAddTarget(null)}
          onAdded={(setTitle) => {
            setAddTarget(null);
            setNotice(t("addedToSet", { set: setTitle }));
          }}
        />
      ) : null}

      {tab === "questions" ? (
        <ContentManager key="questions" type="question" onAddToQuestionSet={setAddTarget} />
      ) : (
        <ContentManager key="sets" type="question_set" />
      )}
    </div>
  );
}

function AddToSetPanel({
  question,
  onClose,
  onAdded,
}: {
  question: ContentRevision;
  onClose: () => void;
  onAdded: (setTitle: string) => void;
}) {
  const t = useTranslations("auth.cms.questionBank");
  const tc = useTranslations("auth.cms.common");
  const [sets, setSets] = useState<readonly ContentRevision[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [drafts, changes] = await Promise.all([
          listContentRevisions({ type: "question_set", status: "draft", limit: 50 }),
          listContentRevisions({ type: "question_set", status: "changes_requested", limit: 50 }),
        ]);
        if (!cancelled)
          setSets(
            [...drafts.items, ...changes.items].filter(
              (s) =>
                s.canAuthor &&
                s.curriculumId === question.curriculumId &&
                (!question.subjectId || !s.subjectId || s.subjectId === question.subjectId),
            ),
          );
      } catch {
        if (!cancelled) setError(tc("loadError"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tc, question.curriculumId, question.subjectId]);

  const errorText = useCmsError();
  async function addTo(set: ContentRevision) {
    setBusyId(set.id);
    setError(null);
    try {
      const full = await getContentRevision(set.id);
      const existing = Array.isArray(full.revision.questionItems)
        ? (full.revision.questionItems as { questionRevisionId?: unknown; marks?: number }[])
        : [];
      const items = existing
        .map((it) => it.questionRevisionId)
        .filter((v): v is string => typeof v === "string");
      if (items.includes(question.id)) {
        setError(t("alreadyInSet"));
        return;
      }
      await updateContentRevision({
        ...full.revision,
        expectedVersion: full.revision.version,
        mutationId: crypto.randomUUID(),
        draftOnly: true,
        revisionId: set.id,
        type: "question_set",
        curriculumId: full.revision.curriculumId,
        chapterId: full.revision.chapterId ?? null,
        topicId: full.revision.topicId ?? null,
        titleEn: full.revision.titleEn,
        language: typeof full.revision.language === "string" ? full.revision.language : "en",
        ownershipDeclaration: String(full.revision.ownershipDeclaration ?? ""),
        questionItems: [
          ...existing.map(({ questionRevisionId, marks }) => ({
            questionRevisionId,
            ...(typeof marks === "number" ? { marksOverride: marks } : {}),
          })),
          { questionRevisionId: question.id },
        ],
      });
      onAdded(full.revision.titleEn ?? set.id);
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section
      aria-label={t("addToSetTitle")}
      className="space-y-3 rounded-2xl border border-border bg-surface px-4 py-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-base font-extrabold text-ink">
          {t("addToSetTitle")}: {question.titleEn}
        </h3>
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          {tc("cancel")}
        </Button>
      </div>
      <AuthErrorAlert message={error} />
      {sets.length === 0 ? (
        <EmptyState title={t("noSets")} hint={t("noSetsHint")} />
      ) : (
        <ul className="flex flex-wrap gap-2">
          {sets.map((set) => (
            <li key={set.id}>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={!!busyId}
                onClick={() => void addTo(set)}
              >
                + {set.titleEn} ({set.status})
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
