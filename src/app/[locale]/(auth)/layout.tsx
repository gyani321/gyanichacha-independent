import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { AuthProvider } from "@/components/auth/auth-provider";

/**
 * Compact authentication layout (Phase 6.3B): slim header + centered
 * single-column form area. The former split-screen mascot panel is gone —
 * forms (login/register/forgot/verify), account setup, onboarding, and
 * parent pages share this calm, focused chrome. Authenticated student
 * pages live in the (student) group and never render here.
 */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const tc = await getTranslations("common");

  return (
    <NextIntlClientProvider>
      <AuthProvider>
        <div className="platform-shell flex min-h-dvh flex-col bg-canvas text-ink">
          <header className="border-b border-border bg-surface">
            <div className="container-page flex h-14 items-center justify-between gap-4">
              <Link
                href="/"
                className="min-w-0 rounded-md focus-visible:outline-2 focus-visible:outline-brand"
                aria-label={tc("backHome")}
              >
                <Logo tagline={tc("brandTagline")} />
              </Link>
              <LanguageSwitcher />
            </div>
          </header>

          <main
            id="main-content"
            className="flex flex-1 items-start justify-center px-4 py-8 sm:py-12"
          >
            <div className="w-full max-w-xl">{children}</div>
          </main>
        </div>
      </AuthProvider>
    </NextIntlClientProvider>
  );
}
