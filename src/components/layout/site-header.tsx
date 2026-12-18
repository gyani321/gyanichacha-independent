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
    <header className="sticky top-0 z-40 border-b border-border bg-canvas/92 backdrop-blur supports-[backdrop-filter]:bg-canvas/80">
      <div className="container-page flex h-14 items-center justify-between gap-4">
        <Link href="/" className="min-w-0 rounded-lg" aria-label={tc("brandTagline")}>
          <Logo tagline={tc("brandTagline")} />
        </Link>

        <nav aria-label={tc("mainNav")} className="hidden xl:block">
          <ul className="flex items-center gap-1.5">
            {PRIMARY_NAV.map((item) => (
              <li key={item.labelKey}>
                <Link
                  href={item.href}
                  className="inline-flex min-h-9 items-center rounded-md px-2.5 text-[13px] font-medium text-ink-soft transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-brand"
                >
                  {t(item.labelKey)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="hidden items-center gap-2 xl:flex">
          <LanguageSwitcher />
          <AuthNavLinks className="flex" />
        </div>

        <div className="flex shrink-0 items-center gap-2 xl:hidden">
          <LanguageSwitcher />
          <MobileNav />
        </div>
      </div>
    </header>
  );
}
