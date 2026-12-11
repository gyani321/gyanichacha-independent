"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { GRADE_IDS, type Grade } from "@/types";
import { BrandIcon } from "@/components/brand/logo";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icons";
import { Modal } from "@/components/ui/modal";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { cn } from "@/lib/utils";

export function PreviewToolbar({ grade }: { grade: Grade }) {
  const t = useTranslations("preview.toolbar");
  const tp = useTranslations("preview");
  const td = useTranslations("preview.demo");
  const tc = useTranslations("common");
  const router = useRouter();
  const selectId = useId();
  const [infoOpen, setInfoOpen] = useState(false);

  const hasPrevious = grade > 1;
  const hasNext = grade < 12;

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur">
      <div className="mx-auto flex max-w-[84rem] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 sm:px-6">
        <Link
          href="/preview"
          className="inline-flex items-center gap-2 rounded-lg"
          aria-label={tp("backToAll")}
        >
          <BrandIcon className="size-8" />
          <span className="hidden text-sm font-extrabold tracking-tight text-ink sm:inline">
            GyaniChacha
          </span>
        </Link>

        <Badge variant="preview">
          <span className="size-1.5 rounded-full bg-brand" aria-hidden="true" />
          {tp("bannerLabel")}
        </Badge>

        <p className="hidden max-w-md text-xs leading-5 text-muted xl:block">{tp("bannerBody")}</p>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <LanguageSwitcher className="hidden sm:inline-flex" />

          <nav aria-label={t("label")} className="hidden items-center gap-1 sm:flex">
            {hasPrevious ? (
              <Link
                href={`/preview/class/${grade - 1}`}
                aria-label={t("previous")}
                className="grid size-9 place-items-center rounded-lg border border-border bg-surface text-ink-soft transition-colors hover:bg-surface-muted hover:text-ink"
              >
                <Icon name="chevron-left" size={17} />
              </Link>
            ) : (
              <span
                aria-disabled="true"
                aria-label={t("previous")}
                className="grid size-9 place-items-center rounded-lg border border-border bg-surface-muted text-muted/50"
              >
                <Icon name="chevron-left" size={17} />
              </span>
            )}
            {hasNext ? (
              <Link
                href={`/preview/class/${grade + 1}`}
                aria-label={t("next")}
                className="grid size-9 place-items-center rounded-lg border border-border bg-surface text-ink-soft transition-colors hover:bg-surface-muted hover:text-ink"
              >
                <Icon name="chevron-right" size={17} />
              </Link>
            ) : (
              <span
                aria-disabled="true"
                aria-label={t("next")}
                className="grid size-9 place-items-center rounded-lg border border-border bg-surface-muted text-muted/50"
              >
                <Icon name="chevron-right" size={17} />
              </span>
            )}
          </nav>

          <div className="flex items-center gap-1.5">
            <label htmlFor={selectId} className="sr-only">
              {t("selectClass")}
            </label>
            <select
              id={selectId}
              value={grade}
              onChange={(event) => {
                router.push(`/preview/class/${event.target.value}`);
              }}
              className="min-h-9 rounded-lg border border-border bg-surface px-2 text-xs font-bold text-ink"
            >
              {GRADE_IDS.map((item) => (
                <option key={item} value={item}>
                  {tc("class", { grade: item })}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setInfoOpen(true)}
            aria-label={t("about")}
            className="grid size-9 place-items-center rounded-lg border border-border bg-surface text-ink-soft transition-colors hover:bg-surface-muted hover:text-ink"
          >
            <Icon name="info" size={17} />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 border-t border-border bg-surface-muted/50 px-4 py-1.5 sm:px-6 xl:hidden">
        <Icon name="info" size={13} className="shrink-0 text-brand-strong" />
        <p className="truncate text-[0.68rem] text-muted">{tp("bannerBody")}</p>
        <span className="ml-auto shrink-0 text-[0.68rem] font-semibold text-brand-strong">
          {td("label")}
        </span>
      </div>

      <Modal
        open={infoOpen}
        onClose={() => setInfoOpen(false)}
        title={t("dialogTitle")}
        closeLabel={t("close")}
      >
        <p>{t("dialogBody")}</p>
        <p className="mt-3 text-xs">{td("note")}</p>
        <Link
          href="/preview"
          className={cn(
            "mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-brand px-3 text-xs font-bold text-on-brand hover:bg-brand-strong",
          )}
        >
          {tp("backToAll")}
          <Icon name="arrow-right" size={14} />
        </Link>
      </Modal>
    </header>
  );
}
