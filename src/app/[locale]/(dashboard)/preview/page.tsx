import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { GRADE_IDS } from "@/types";
import { isMvpGrade } from "@/config";
import { THEME_ORDER } from "@/config/navigation";
import { LEARNING_THEMES } from "@/themes";
import { Logo } from "@/components/brand/logo";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { cn } from "@/lib/utils";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "preview" });

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: { canonical: `/${locale}/preview` },
    robots: { index: false, follow: false },
  };
}

export default async function PreviewIndexPage() {
  const t = await getTranslations("preview");
  const tt = await getTranslations("themes");
  const tc = await getTranslations("common");

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-[84rem] flex-wrap items-center gap-3 px-4 py-2.5 sm:px-6">
          <Link href="/" aria-label={tc("brandTagline")} className="rounded-lg">
            <Logo tagline={tc("brandTagline")} />
          </Link>
          <Badge variant="preview" className="ml-1">
            {t("bannerLabel")}
          </Badge>
          <div className="ml-auto flex items-center gap-2">
            <LanguageSwitcher className="hidden sm:inline-flex" />
            <Link href="/" className={buttonStyles({ variant: "secondary", size: "sm" })}>
              {t("backHome")}
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto w-full max-w-[84rem] px-4 py-8 sm:px-6 sm:py-12">
        <div className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-strong">
            {t("eyebrow")}
          </p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            {t("title")}
          </h1>
          <p className="mt-3 text-base leading-7 text-muted">{t("body")}</p>
          <p className="mt-3 flex items-start gap-2 rounded-xl border border-warning/25 bg-warning-soft/50 px-3 py-2 text-xs leading-5 text-warning">
            <Icon name="info" size={15} className="mt-0.5 shrink-0" />
            {t("bannerBody")}
          </p>
        </div>

        <section aria-labelledby="theme-overview" className="mt-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2
                id="theme-overview"
                className="font-display text-xl font-extrabold tracking-tight text-ink"
              >
                {t("themeOverview")}
              </h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-muted">{t("overviewBody")}</p>
            </div>
            <Link href="/#age-adaptive" className={buttonStyles({ variant: "ghost", size: "sm" })}>
              {tc("seeHowItWorks")}
              <Icon name="arrow-right" size={15} />
            </Link>
          </div>

          <div className="mt-6 grid gap-5 lg:grid-cols-2">
            {THEME_ORDER.map((themeId) => {
              const theme = LEARNING_THEMES[themeId];
              const [min, max] = theme.gradeRange;
              const grades = GRADE_IDS.filter((grade) => grade >= min && grade <= max);

              return (
                <article
                  key={themeId}
                  className="overflow-hidden rounded-card border border-border bg-surface shadow-card"
                >
                  <div
                    className={cn(
                      "border-b border-border bg-brand-soft/70 p-5",
                      theme.presentation.paletteClass,
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-display text-lg font-extrabold tracking-tight text-ink">
                          {tt(`${themeId}.name`)}
                        </h3>
                        <p className="mt-0.5 text-xs font-semibold text-brand-strong">
                          {tt(`${themeId}.grades`)} · {tt(`${themeId}.focus`)}
                        </p>
                      </div>
                      <span className="flex shrink-0 items-center gap-1" aria-hidden="true">
                        {theme.presentation.swatches.map((colour) => (
                          <span
                            key={colour}
                            className="size-3.5 rounded-full border border-black/10"
                            style={{ backgroundColor: colour }}
                          />
                        ))}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-ink-soft">
                      {tt(`${themeId}.tagline`)}
                    </p>
                  </div>

                  <div className="p-5">
                    <p className="text-xs font-bold uppercase tracking-wide text-muted">
                      {t("chooseClass")}
                    </p>
                    <ul className="mt-3 grid grid-cols-3 gap-2">
                      {grades.map((grade) => (
                        <li key={grade}>
                          <Link
                            href={`/preview/class/${grade}`}
                            aria-label={t("classAria", { grade })}
                            className={cn(
                              "flex min-h-16 flex-col items-center justify-center rounded-xl border text-center transition-colors",
                              isMvpGrade(grade)
                                ? "border-brand/45 bg-brand-soft text-brand-strong hover:border-brand"
                                : "border-border bg-canvas text-ink-soft hover:border-border-strong hover:bg-surface-muted",
                            )}
                          >
                            <span className="font-display text-xl font-extrabold leading-none">
                              {grade}
                            </span>
                            <span className="mt-1 text-[0.65rem] font-semibold uppercase tracking-wide">
                              {tc("classShort")}
                            </span>
                            {isMvpGrade(grade) ? (
                              <span className="mt-0.5 text-[0.58rem] font-bold uppercase tracking-wide text-brand-strong">
                                {t("firstRelease")}
                              </span>
                            ) : null}
                          </Link>
                        </li>
                      ))}
                    </ul>
                    <Link
                      href={`/preview/class/${min}`}
                      className="mt-3 inline-flex min-h-9 items-center gap-1 text-sm font-bold text-brand-strong hover:underline"
                    >
                      {t("openTheme")}
                      <Icon name="arrow-right" size={15} />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <footer className="mt-10 flex flex-col gap-3 border-t border-border pt-5 text-xs leading-5 text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>{tc("syntheticData")}</p>
          <Link
            href="/"
            className="inline-flex items-center gap-1 font-semibold text-brand-strong hover:underline"
          >
            {t("backHome")}
            <Icon name="arrow-right" size={13} />
          </Link>
        </footer>
      </main>
    </div>
  );
}
