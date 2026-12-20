"use client";

import { usePublishingAccess } from "./editor-tools";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { AuthSuccessAlert } from "@/components/auth/auth-ui";
import { QuestionSetForm } from "./question-set-form";
import { QuestionBuilder } from "./question-builder";
import { ContentForm } from "./content-form";
import { ContentLibrary } from "./content-library";
import { type ContentRevision } from "@/services/cms/cms-service";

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

export function ContentManager({
  type,
  initialCurriculumId,
  initialChapterId,
  initialTopicId,
  hideCascade,
  onSaved,
  onAddToQuestionSet,
}: ContentManagerProps) {
  const studio = useTranslations("auth.cms.studio");
  const access = usePublishingAccess(),
    d = useTranslations("auth.cms.direct"),
    lib = useTranslations("auth.cms.library");
  const tc = useTranslations("auth.cms.common");
  const [showForm, setShowForm] = useState(false);
  const [libraryKey, setLibraryKey] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  function saved(id: string, published?: boolean) {
    setShowForm(false);
    setLibraryKey((k) => k + 1);
    onSaved?.(id);
    setNotice(published ? lib("published") : tc("saved"));
  }
  return (
    <div className="space-y-5">
      <AuthSuccessAlert message={notice} />
      <div className="flex flex-wrap gap-2">
        {access.canAuthor && (
          <Button
            data-leave-editor=""
            onClick={() => {
              setNotice(null);
              setShowForm(!showForm);
            }}
          >
            {showForm
              ? tc("cancel")
              : type === "question"
                ? d("multi")
                : d("createType", {
                    type: type === "question_set" ? d("set") : studio("type." + type),
                  })}
          </Button>
        )}
      </div>
      {showForm &&
        (type === "question_set" ? (
          <QuestionSetForm onSaved={saved} />
        ) : type === "question" ? (
          <QuestionBuilder
            initialCurriculumId={initialCurriculumId}
            initialChapterId={initialChapterId}
            initialTopicId={initialTopicId}
            onSaved={() => setLibraryKey((k) => k + 1)}
          />
        ) : (
          <ContentForm
            type={type}
            initialCurriculumId={initialCurriculumId}
            initialChapterId={initialChapterId}
            initialTopicId={initialTopicId}
            hideCascade={hideCascade}
            onSaved={saved}
          />
        ))}
      {!showForm && (
        <ContentLibrary
          onInteract={() => setNotice(null)}
          key={libraryKey}
          type={type}
          onAddToQuestionSet={onAddToQuestionSet}
          initialCurriculumId={initialCurriculumId}
          initialChapterId={initialChapterId}
          initialTopicId={initialTopicId}
        />
      )}
    </div>
  );
}
