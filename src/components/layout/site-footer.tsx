import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { APP_COPYRIGHT_YEAR, FOOTER_GROUPS } from "@/config";
import { Logo } from "@/components/brand/logo";
import { Badge } from "@/components/ui/badge";
import { LanguageSwitcher } from "./language-switcher";

export function SiteFooter() {
  const t = useTranslations("footer");
  const tc = useTranslations("common");

  return (
    <footer className="border-t border-border bg-surface">
      <div className="container-page py-12 sm:py-14">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_2.6fr]">
          <div>
            <Link href="/" className="inline-flex rounded-lg">
              <Logo tagline={tc("brandTagline")} />
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-6 text-muted">{t("tagline")}</p>
            <div className="mt-5">
              <LanguageSwitcher />
            </div>
          </div>

          <nav
            aria-label={tc("footerNav")}
            className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:grid-cols-5"
          >
            {FOOTER_GROUPS.map((group) => (
              <div key={group.titleKey}>
                <h2 className="font-display text-xs font-bold uppercase tracking-[0.14em] text-ink">
                  {t(group.titleKey)}
                </h2>
                <ul className="mt-3 space-y-2">
                  {group.links.map((link) => (
                    <li key={link.labelKey}>
                      <Link
                        href={link.href}
                        className="inline-flex min-h-7 items-center text-sm text-muted transition-colors hover:text-ink"
                      >
                        {t(link.labelKey)}
                      </Link>
                    </li>
                  ))}
                  {group.pendingKeys?.map((key) => (
                    <li
                      key={key}
                      className="flex flex-wrap items-center gap-1.5 text-sm text-muted"
                    >
                      <span>{t(key)}</span>
                      {key === "help" || key === "report" ? (
                        <Badge variant="neutral" className="text-[0.65rem]">
                          {tc("comingSoon")}
                        </Badge>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="mt-10 flex flex-col gap-4 border-t border-border pt-6 text-xs leading-5 text-muted sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <p>{t("copyright", { year: APP_COPYRIGHT_YEAR })}</p>
            <p>{t("legalNote")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span>{t("privacySoon")}</span>
            <span aria-hidden="true" className="hidden sm:inline">
              ·
            </span>
            <span>{t("termsSoon")}</span>
            <Badge variant="outline" className="text-[0.65rem]">
              {t("builtNote")}
            </Badge>
          </div>
        </div>
      </div>
    </footer>
  );
}
