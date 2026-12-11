import { useTranslations } from "next-intl";
import type { Grade } from "@/types";
import { Icon } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

/** Synthetic identity for preview dashboards. Never a real student. */
export function PreviewProfile({ grade, className }: { grade: Grade; className?: string }) {
  const t = useTranslations("preview.demo");
  const tc = useTranslations("common");

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-brand-strong">
        <Icon name="star" size={17} />
      </span>
      <div className="min-w-0">
        <p className="truncate text-xs font-bold text-ink">{t("learner")}</p>
        <p className="truncate text-[0.65rem] font-medium text-muted">
          {t("classProfile", { grade })}
        </p>
      </div>
      <span className="sr-only">{tc("syntheticData")}</span>
    </div>
  );
}
