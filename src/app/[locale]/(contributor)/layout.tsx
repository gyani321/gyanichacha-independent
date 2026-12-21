import { NextIntlClientProvider } from "next-intl";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { AuthProvider } from "@/components/auth/auth-provider";
import { ContributorNav } from "@/components/cms/contributor-nav";
import { ContributorMobileNav } from "@/components/cms/contributor-mobile-nav";

/**
 * Contributor Studio shell (Phase 6.3B): professional SaaS chrome matching
 * the admin shell (sidebar on desktop, scrollable pill nav on mobile).
 * Pages keep their own ContributorGuard — this layout is presentation only.
 */
export default async function ContributorLayout({ children }: { children: React.ReactNode }) {
  const tc = await getTranslations("common");
  const tp = await getTranslations("auth.pages");

  return (
    <NextIntlClientProvider>
      <AuthProvider>
        <div className="platform-shell flex min-h-dvh bg-canvas text-ink">
          <aside
            aria-label={tp("contributorTitle")}
            className="sticky top-0 hidden h-dvh w-64 shrink-0 border-r border-border bg-surface lg:block"
          >
            <div className="flex h-12 items-center border-b border-border px-3">
              <Link
                href="/"
                className="min-w-0 rounded-md focus-visible:outline-2 focus-visible:outline-brand"
                aria-label={tc("backHome")}
              >
                <Logo tagline={tc("brandTagline")} />
              </Link>
            </div>
            <Suspense
              fallback={
                <div
                  className="h-10 w-full animate-pulse rounded-md bg-surface-muted"
                  aria-hidden="true"
                />
              }
            >
              <ContributorNav />
            </Suspense>
          </aside>

          <div className="flex min-w-0 flex-1 flex-col">
            <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur">
              <div className="flex h-12 items-center gap-2 px-3 sm:px-5">
                <p className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">
                  {tp("contributorTitle")}
                </p>
                <LanguageSwitcher />
              </div>
              <div className="lg:hidden">
                <Suspense
                  fallback={
                    <div
                      className="h-10 w-full animate-pulse bg-surface-muted"
                      aria-hidden="true"
                    />
                  }
                >
                  <ContributorMobileNav />
                </Suspense>
              </div>
            </header>
            <main
              id="main-content"
              className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6"
            >
              {children}
            </main>
          </div>
        </div>
      </AuthProvider>
    </NextIntlClientProvider>
  );
}
