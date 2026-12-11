import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import { Mascot } from "@/components/brand/mascot";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { AuthProvider } from "@/components/auth/auth-provider";

/**
 * Focused authentication layout: brand header, form column, and an
 * educational illustration panel on large screens. The public site header/
 * footer are intentionally replaced here so sign-in stays a calm, single
 * task (the account page keeps its own logout/back-home actions).
 */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("auth.layout");
  const tc = await getTranslations("common");

  return (
    <AuthProvider>
    <div className="flex min-h-dvh flex-col bg-canvas">
      <header className="border-b border-border bg-surface/80">
        <div className="container-page flex h-[4.5rem] items-center justify-between gap-4">
          <Link href="/" className="min-w-0 rounded-lg" aria-label={tc("backHome")}>
            <Logo tagline={tc("brandTagline")} />
          </Link>
          <LanguageSwitcher />
        </div>
      </header>

      <main id="main-content" className="flex flex-1 items-center">
        <div className="grid w-full lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
          <div className="px-4 py-10 sm:px-8 lg:py-14">{children}</div>
          <div
            aria-hidden="true"
            className="relative hidden items-center justify-center overflow-hidden bg-brand-strong lg:flex"
          >
            <div className="surface-dots pointer-events-none absolute inset-0 opacity-[0.16]" />
            <svg
              viewBox="0 0 320 190"
              className="pointer-events-none absolute inset-x-8 top-10 h-44 w-[calc(100%-4rem)] opacity-70"
              focusable="false"
            >
              <circle cx="282" cy="30" r="17" fill="#FFB340" />
              <path d="M36 150c0-58 47-104 104-104 10 0 20 1 28 4" fill="none" stroke="#F2785C" strokeWidth="9" strokeLinecap="round" />
              <path d="M58 150c0-44 36-80 80-80 8 0 16 1 23 3" fill="none" stroke="#FFB340" strokeWidth="9" strokeLinecap="round" />
              <path d="M80 150c0-30 24-54 54-54 6 0 12 1 17 2" fill="none" stroke="#3F9D7B" strokeWidth="9" strokeLinecap="round" />
            </svg>
            <div className="relative px-10 text-center text-white">
              <div className="mx-auto w-52">
                <Mascot expression="welcoming" decorative className="drop-shadow-[0_18px_28px_rgba(0,0,0,0.3)]" />
              </div>
              <p className="mx-auto mt-2 max-w-sm font-display text-2xl font-extrabold leading-snug">
                {t("panelTitle")}
              </p>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-white/75">{t("panelBody")}</p>
            </div>
          </div>
        </div>
      </main>
    </div>
    </AuthProvider>
  );
}
