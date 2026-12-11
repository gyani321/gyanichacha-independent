import { useTranslations } from "next-intl";
import type { Grade } from "@/types";
import type { SubjectNameKey } from "@/i18n/content";
import { cn } from "@/lib/utils";

/**
 * Distinguishes subjects in the first planned release (CBSE Classes 6–8
 * Mathematics and Science) from subjects shown only as interface demos.
 */
export function isFirstReleaseSubject(grade: Grade, subject: SubjectNameKey): boolean {
  return grade >= 6 && grade <= 8 && (subject === "mathematics" || subject === "science");
}

export function SubjectSupportBadge({
  grade,
  subject,
  className,
}: {
  grade: Grade;
  subject: SubjectNameKey;
  className?: string;
}) {
  const tc = useTranslations("common");
  const firstRelease = isFirstReleaseSubject(grade, subject);

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[0.62rem] font-bold uppercase tracking-wide",
        firstRelease
          ? "border-success/40 bg-success-soft text-success"
          : "border-border bg-surface-muted text-muted",
        className,
      )}
    >
      {firstRelease ? tc("firstReleaseSubject") : tc("demoSubject")}
    </span>
  );
}
