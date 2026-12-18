import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { APP_COPYRIGHT_YEAR, FOOTER_GROUPS } from "@/config";
import { Logo } from "@/components/brand/logo";
export function SiteFooter() {
  const t = useTranslations("footer"),
    common = useTranslations("common");
  return (
    <footer className="academic-footer bg-brand-strong text-canvas">
      <div className="container-page py-10">
        <div className="grid gap-8 lg:grid-cols-[1fr_3fr]">
          <div>
            <Link href="/" className="inline-flex">
              <Logo className="grayscale invert mix-blend-screen" />
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed">{t("tagline")}</p>
          </div>
          <nav
            aria-label={common("footerNav")}
            className="grid grid-cols-2 gap-5 text-sm sm:grid-cols-5"
          >
            {FOOTER_GROUPS.map((group) => (
              <div key={group.titleKey}>
                <h2 className="mb-3 font-bold">{t(group.titleKey)}</h2>
                <ul className="space-y-1">
                  {group.links.map((link) => (
                    <li key={link.labelKey}>
                      <Link
                        className="inline-block py-1 text-brand-soft hover:underline"
                        href={link.href}
                      >
                        {t(link.labelKey)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="mt-8 flex flex-wrap justify-between gap-4 border-t border-canvas/30 pt-5 text-xs">
          <p>{t("copyright", { year: APP_COPYRIGHT_YEAR })}</p>
          <p>{t("legalNote")}</p>
        </div>
      </div>
    </footer>
  );
}
