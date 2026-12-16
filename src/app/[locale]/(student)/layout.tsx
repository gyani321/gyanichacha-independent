import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { AuthProvider } from "@/components/auth/auth-provider";
import { StudentNav } from "@/components/learning/student-nav";

/**
 * Authenticated student learning layout (Phase 6): wide functional pages
 * (dashboard, subjects, workspace, bookmarks, activity) with student
 * navigation. Authorization is still enforced by every page's server
 * callables — this layout is presentation only.
 */
export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const tc = await getTranslations("common");
  return (
    <AuthProvider>
      <div className="flex min-h-dvh flex-col bg-canvas">
        <header className="border-b border-border bg-surface/80">
          <div className="container-page flex h-[4.5rem] items-center justify-between gap-4">
            <Link href="/" className="min-w-0 rounded-lg" aria-label={tc("backHome")}>
              <Logo tagline={tc("brandTagline")} />
            </Link>
            <Suspense fallback={<span className="h-11 w-24" aria-hidden="true" />}>
              <LanguageSwitcher />
            </Suspense>
          </div>
        </header>
        <Suspense fallback={<div className="h-[3.75rem] border-b border-border bg-surface/70" aria-hidden="true" />}>
          <StudentNav />
        </Suspense>
        <main id="main-content" className="flex-1">
          <div className="container-page py-8">{children}</div>
        </main>
      </div>
    </AuthProvider>
  );
}
