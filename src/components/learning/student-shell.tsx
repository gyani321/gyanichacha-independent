"use client";

import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { Icon } from "@/components/ui/icons";
import { useAuth } from "@/components/auth/auth-provider";
import { signOutCurrentUser } from "@/services/auth";
import { cn } from "@/lib/utils";
import { StudentNav, STUDENT_NAV_ITEMS, isStudentNavActive } from "./student-nav";

/**
 * Authenticated student application shell (Phase 6.3B): desktop sidebar,
 * slim header (mobile menu, current section, language, profile menu),
 * mobile drawer. Presentation only — every page still enforces its own
 * server authorization. No auth split-screen chrome anywhere here.
 */
export function StudentShell({ children }: { children: ReactNode }) {
  const t = useTranslations("auth.learning");
  const tc = useTranslations("common");
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  const currentItem = STUDENT_NAV_ITEMS.find((item) => isStudentNavActive(pathname, item.href));

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDrawerOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    drawerRef.current?.querySelector<HTMLElement>("a, button")?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  useEffect(() => {
    if (!accountOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target as Node)) {
        setAccountOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAccountOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [accountOpen]);

  async function handleLogout() {
    await signOutCurrentUser().catch(() => undefined);
    router.push("/");
  }

  const initials = (user?.displayName || user?.email || "S")
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");

  return (
    <div className="platform-shell flex min-h-dvh bg-canvas text-ink">
      {/* Desktop sidebar */}
      <aside aria-label={t("navLabel")} className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-border bg-surface lg:flex">
        <div className="flex h-12 items-center border-b border-border px-3">
          <Link href="/" className="min-w-0 rounded-md focus-visible:outline-2 focus-visible:outline-brand" aria-label={tc("backHome")}>
            <Logo />
          </Link>
        </div>
        <div className="min-h-0 flex-1">
          <StudentNav />
        </div>
      </aside>

      {/* Mobile drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label={t("navLabel")}>
          <button
            type="button"
            aria-label={t("navLabel")}
            onClick={() => {
              setDrawerOpen(false);
              menuButtonRef.current?.focus();
            }}
            className="absolute inset-0 bg-black/40"
          />
          <div ref={drawerRef} className="relative flex h-full w-72 max-w-[85vw] flex-col bg-surface shadow-raised">
            <div className="flex h-12 items-center justify-between border-b border-border px-3">
              <Logo />
              <button
                type="button"
                aria-label={t("navLabel")}
                onClick={() => {
                  setDrawerOpen(false);
                  menuButtonRef.current?.focus();
                }}
                className="grid size-9 place-items-center rounded-md text-ink-soft hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-brand"
              >
                <Icon name="close" size={18} />
              </button>
            </div>
            <StudentNav onNavigate={() => setDrawerOpen(false)} />
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur">
          <div className="flex h-12 items-center gap-2 px-3 sm:px-5">
            <button
              ref={menuButtonRef}
              type="button"
              aria-expanded={drawerOpen}
              aria-label={t("navLabel")}
              onClick={() => setDrawerOpen((value) => !value)}
              className="grid size-9 shrink-0 place-items-center rounded-md border border-border bg-surface text-ink focus-visible:outline-2 focus-visible:outline-brand lg:hidden"
            >
              <Icon name="menu" size={18} />
            </button>
            <p className="min-w-0 flex-1 truncate text-sm font-semibold text-ink" aria-current={currentItem ? "page" : undefined}>
              {currentItem ? t(currentItem.key as never) : tc("brandTagline")}
            </p>
            <Suspense fallback={<span className="h-9 w-20" aria-hidden="true" />}>
              <LanguageSwitcher />
            </Suspense>
            <div ref={accountMenuRef} className="relative shrink-0">
              <button
                type="button"
                aria-label={t("navAccount")} aria-haspopup="menu"
                aria-expanded={accountOpen}
                onClick={() => setAccountOpen((value) => !value)}
                className="flex min-h-11 min-w-11 items-center gap-1.5 rounded-md px-1.5 transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-brand"
              >
                <span aria-hidden="true" className="grid size-8 place-items-center rounded-full bg-brand-soft text-xs font-bold text-brand-strong">
                  {initials}
                </span>
                <Icon name="chevron-down" size={15} className={cn("text-muted transition-transform", accountOpen && "rotate-180")} />
              </button>
              {accountOpen ? (
                <div role="menu" aria-label={t("navLabel")} className="absolute right-0 z-50 mt-1.5 w-60 rounded-lg border border-border bg-surface p-1 shadow-raised">
                  <div className="px-3 py-2">
                    <p className="truncate text-sm font-semibold text-ink">{user?.displayName || user?.email || ""}</p>
                    {user?.email ? <p className="truncate text-xs text-muted">{user.email}</p> : null}
                  </div>
                  <div className="border-t border-border pt-1">
                    <Link href="/profile" role="menuitem" onClick={() => setAccountOpen(false)} className="flex min-h-9 items-center gap-2 rounded-md px-3 text-sm font-medium text-ink-soft hover:bg-surface-muted hover:text-ink">
                      <Icon name="user" size={16} /> {t("navProfile")}
                    </Link>
                    <Link href="/account" role="menuitem" onClick={() => setAccountOpen(false)} className="flex min-h-9 items-center gap-2 rounded-md px-3 text-sm font-medium text-ink-soft hover:bg-surface-muted hover:text-ink">
                      <Icon name="settings" size={16} /> {t("navAccount")}
                    </Link>
                    <button type="button" role="menuitem" onClick={() => void handleLogout()} className="flex min-h-9 w-full items-center gap-2 rounded-md px-3 text-left text-sm font-medium text-danger hover:bg-danger-soft">
                      <Icon name="logout" size={16} /> {t("navLogout")}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </header>
        <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
