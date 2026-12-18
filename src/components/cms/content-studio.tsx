"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import {Link} from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/admin/admin-ui";
import { ContentForm } from "./content-form";
import { ContentLibrary } from "./content-library";
import { cn } from "@/lib/utils";

/**
 * Unified Content Studio (Phase 5J.4): one Create flow (choose type →
 * academic location → enter content), tabbed library with shared filters.
 * Legacy /admin/videos and /admin/notes render this studio preset to a tab,
 * preserving their routes without the old repeated managers/filters.
 */

type StudioTab = "all" | "video" | "lesson" | "notes" | "question";

const TABS: readonly StudioTab[] = ["all", "video", "lesson", "notes", "question"];
const CREATE_TYPES = ["video", "lesson", "note", "resource", "question"] as const;

export function ContentStudio({
  initialTab,
  initialCurriculumId,
  initialChapterId,
  initialTopicId,
}: {
  initialTab?: string;
  initialCurriculumId?: string;
  initialChapterId?: string | null;
  initialTopicId?: string | null;
}) {
  const t = useTranslations("auth.cms.studio");
  const [tab, setTab] = useState<StudioTab>(
    initialTab === "video" || initialTab === "lesson" || initialTab === "notes" || initialTab === "question"
      ? initialTab
      : "all",
  );
  const [createType, setCreateType] = useState<string | null>(null);
  const [libraryKey, setLibraryKey] = useState(0);
  const hasPreset = Boolean(initialCurriculumId && initialTopicId);

  const libraryType = useMemo<string | readonly string[]>(() => {
    if (tab === "all") return "";
    if (tab === "notes") return ["note", "resource"];
    return tab;
  }, [tab]);

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("title")}
        description={t("intro")}
        action={
          <Button
            type="button"
            size="md"
            aria-expanded={createType !== null}
            onClick={() => setCreateType((v) => (v ? null : "lesson"))}
          >
            {createType ? t("cancelCreate") : t("createContent")}
          </Button>
        }
      />

      {createType ? (
        <section aria-label={t("chooseType")} className="space-y-3 rounded-2xl border border-border bg-surface px-4 py-4">
          <p className="text-sm font-bold text-ink">{t("chooseType")}</p>
          <div className="inline-flex max-w-full flex-wrap gap-0.5 rounded-lg border border-border bg-surface-muted/60 p-1" role="group" aria-label={t("chooseType")}>
            {CREATE_TYPES.map((kind) => (
              <button
                key={kind}
                type="button"
                aria-pressed={createType === kind}
                onClick={() => setCreateType(kind)}
                className={cn(
                  "min-h-8 rounded-md px-3 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand",
                  createType === kind
                    ? "bg-brand-soft text-brand-strong"
                    : "text-ink-soft hover:bg-surface hover:text-ink",
                )}
              >
                {t(`type.${kind}` as never)}
              </button>
            ))}
          </div>
          {createType==="question" && <Link href="/admin/question-sets" className="inline-block text-sm font-semibold text-brand underline">{t("sets")}</Link>}
          <ContentForm
            key={`${createType}-${initialCurriculumId ?? ""}-${initialTopicId ?? ""}`}
            type={createType}
            initialCurriculumId={initialCurriculumId}
            initialChapterId={initialChapterId}
            initialTopicId={initialTopicId}
            hideCascade={hasPreset}
            onSaved={() => {
              if(createType!=="question")setCreateType(null);
              setLibraryKey((k) => k + 1);
            }}
          />
        </section>
      ) : null}

      <div className="inline-flex max-w-full flex-wrap gap-0.5 rounded-lg border border-border bg-surface p-1" role="tablist" aria-label={t("title")}>
        {TABS.map((tabId) => (
          <button
            key={tabId}
            type="button"
            role="tab"
            aria-selected={tab === tabId}
            onClick={() => setTab(tabId)}
            className={cn(
              "min-h-8 rounded-md px-3 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand",
              tab === tabId
                ? "bg-brand-soft text-brand-strong"
                : "text-ink-soft hover:bg-surface-muted hover:text-ink",
            )}
          >
            {t(`tab.${tabId}` as never)}
          </button>
        ))}
      </div>

      <ContentLibrary
        key={`${libraryKey}-${tab}-${initialTopicId ?? ""}`}
        type={libraryType}
        initialCurriculumId={initialCurriculumId}
        initialChapterId={initialChapterId}
        initialTopicId={initialTopicId}
      />
    </div>
  );
}
