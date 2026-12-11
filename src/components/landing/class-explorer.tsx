import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { GRADE_IDS } from "@/types";
import { isMvpGrade } from "@/config";
import { THEME_ORDER } from "@/config/navigation";
import { LEARNING_THEMES } from "@/themes";
import { Icon, type IconName } from "@/components/ui/icons";
import { SectionHeading } from "@/components/ui/section-heading";
import { cn } from "@/lib/utils";

const THEME_ICONS: Record<(typeof THEME_ORDER)[number], IconName> = {
  "little-explorers": "star",
  "young-explorers": "map",
  "knowledge-champions": "chart",
  "future-achievers": "notebook",
};

export function ClassExplorer() {
  const t = useTranslations("home.classes");
  const tt = useTranslations("themes");
  const tc = useTranslations("common");

  return (
    <section id="classes" className="section-pad bg-surface-muted/45">
      <div className="container-page">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading eyebrow={t("eyebrow")} title={t("title")} body={t("body")} />
          <p className="max-w-md rounded-xl border border-border bg-surface px-4 py-3 text-xs leading-5 text-muted">
            {t("note")}
          </p>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-2">
          {THEME_ORDER.map((themeId) => {
            const theme = LEARNING_THEMES[themeId];
            const [min, max] = theme.gradeRange;
            const grades = GRADE_IDS.filter((grade) => grade >= min && grade <= max);

            return (
              <article
                key={themeId}
                className="flex flex-col overflow-hidden rounded-card border border-border bg-surface shadow-card"
              >
                <div
                  className={cn(
                    "border-b border-border bg-brand-soft/80 p-5 sm:p-6",
                    theme.presentation.paletteClass,
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="grid size-11 place-items-center rounded-xl border border-border bg-surface text-brand-strong">
                      <Icon name={THEME_ICONS[themeId]} size={22} />
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-xl font-extrabold tracking-tight text-ink">
                    {tt(`${themeId}.name`)}
                  </h3>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-brand-strong">
                    <span>{tt(`${themeId}.grades`)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{tt(`${themeId}.focus`)}</span>
                  </p>
                  <p className="mt-2 text-sm font-medium leading-6 text-ink-soft">
                    {tt(`${themeId}.tagline`)}
                  </p>
                  <div className="mt-4 flex items-center gap-1.5" aria-hidden="true">
                    {theme.presentation.swatches.map((colour) => (
                      <span
                        key={colour}
                        className="size-4 rounded-full border border-black/10"
                        style={{ backgroundColor: colour }}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-5 sm:p-6">
                  <p className="text-sm leading-6 text-muted">{tt(`${themeId}.description`)}</p>

                  <ul
                    className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-4"
                    aria-label={tt(`${themeId}.grades`)}
                  >
                    {grades.map((grade) => {
                      const mvp = isMvpGrade(grade);

                      return (
                        <li key={grade}>
                          <Link
                            href={`/preview/class/${grade}`}
                            aria-label={t("openClass", { grade })}
                            className={cn(
                              "flex min-h-14 flex-col items-center justify-center rounded-xl border text-center transition-colors",
                              mvp
                                ? "border-brand/45 bg-brand-soft text-brand-strong hover:border-brand"
                                : "border-border bg-surface text-ink-soft hover:border-border-strong hover:bg-surface-muted",
                            )}
                          >
                            <span className="font-display text-lg font-extrabold leading-none">
                              {grade}
                            </span>
                            <span className="mt-1 text-[0.65rem] font-semibold uppercase tracking-wide">
                              {tc("classShort")}
                            </span>
                            {mvp ? <span className="sr-only">{t("firstRelease")}</span> : null}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>

                  <div className="mt-4 flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-muted">
                      {grades.some(isMvpGrade) ? t("firstRelease") : t("previewChip")}
                    </span>
                    <Link
                      href={`/preview/class/${min}`}
                      className="inline-flex min-h-9 items-center gap-1 text-sm font-bold text-brand-strong hover:underline"
                    >
                      {tc("viewPreview")}
                      <Icon name="arrow-right" size={15} />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
