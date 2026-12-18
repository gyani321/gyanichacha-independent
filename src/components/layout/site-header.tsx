import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { PRIMARY_NAV } from "@/config";
import { Logo } from "@/components/brand/logo";
import { LanguageSwitcher } from "./language-switcher";
import { AuthNavLinks } from "./auth-nav-links";
import { MobileNav } from "./mobile-nav";

export function SiteHeader() {
  const t = useTranslations("nav");
  const tc = useTranslations("common");

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-canvas">
      <div className="container-page flex h-16 items-center justify-between gap-2 sm:gap-4">
        <Link href="/" className="min-w-0 rounded-lg" aria-label={t("home")}>
          <Logo className="site-wordmark" />
        </Link>

        <nav aria-label={tc("mainNav")} className="hidden lg:block">
          <ul className="flex items-center gap-1 xl:gap-4">
            {PRIMARY_NAV.map((item) => (
              <li key={item.labelKey}>
                <Link
                  href={item.href}
                  className="inline-flex min-h-9 items-center rounded-md px-2.5 text-sm font-medium text-ink-soft transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-brand"
                >
                  {t(item.labelKey)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <LanguageSwitcher />
          <AuthNavLinks className="flex" />
        </div>

        <div className="flex shrink-0 items-center gap-2 lg:hidden">
          <LanguageSwitcher />
          <MobileNav />
        </div>
      </div>
    </header>
  );
}
