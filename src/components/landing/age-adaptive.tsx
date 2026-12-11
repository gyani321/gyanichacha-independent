import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { THEME_ORDER } from "@/config/navigation";
import { LEARNING_THEMES } from "@/themes";
import { buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { SectionHeading } from "@/components/ui/section-heading";
import { ThemeThumbnail } from "./theme-thumbnail";
import { cn } from "@/lib/utils";

export function AgeAdaptive() {
  const t = useTranslations("home.age");
  const tt = useTranslations("themes");

  return (
    <section
      id="age-adaptive"
      className="section-pad relative overflow-hidden bg-brand-strong text-white"
    >
      <div
        aria-hidden="true"
        className="surface-dots pointer-events-none absolute inset-0 opacity-[0.16]"
      />
      <div className="container-page relative">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading
            eyebrow={t("eyebrow")}
            title={t("title")}
            body={t("body")}
            tone="inverse"
          />
          <Link
            href="/preview"
            className={buttonStyles({ variant: "secondary", size: "md", className: "self-start" })}
          >
            {t("cta")}
            <Icon name="arrow-right" size={17} />
          </Link>
        </div>

        <ul className="mt-10 grid gap-4 sm:grid-cols-2">
          {THEME_ORDER.map((themeId) => {
            const theme = LEARNING_THEMES[themeId];
            const [min, max] = theme.gradeRange;

            return (
              <li key={themeId}>
                <Link
                  href={`/preview/class/${min}`}
                  aria-label={t("openTheme", { min, max })}
                  className={cn(
                    "group flex h-full flex-col rounded-card border border-white/15 border-t-4 border-t-brand bg-surface p-5 text-ink shadow-raised transition-transform duration-200 hover:-translate-y-0.5 motion-reduce:hover:translate-y-0",
                    theme.presentation.paletteClass,
                  )}
                >
                  <div>
                    <h3 className="font-display text-lg font-extrabold tracking-tight">
                      {tt(`${themeId}.name`)}
                    </h3>
                    <p className="mt-0.5 text-xs font-semibold text-brand-strong">
                      {tt(`${themeId}.grades`)} · {tt(`${themeId}.focus`)}
                    </p>
                  </div>

                  <div className="mt-4 flex-1">
                    <ThemeThumbnail themeId={themeId} />
                  </div>

                  <p className="mt-4 text-sm leading-6 text-muted">{tt(`${themeId}.tagline`)}</p>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-brand-strong group-hover:underline">
                    {t("openTheme", { min, max })}
                    <Icon name="arrow-right" size={14} />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        <p className="mt-5 text-xs leading-5 text-white/70">{t("note")}</p>
      </div>
    </section>
  );
}
