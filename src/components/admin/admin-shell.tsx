"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { useAuth } from "@/components/auth/auth-provider";
import { getAdminContext, type AdminContext } from "@/services/accounts/admin-service";
import { accountErrorCode } from "@/services/accounts/account-service";
import { signOutCurrentUser } from "@/services/auth";
import { cn } from "@/lib/utils";
import { visibleAdminNavGroups } from "@/config/admin-navigation";
import { getFirebaseCapabilities, getEnvironmentBadgeKind } from "@/lib/firebase/capabilities";
import { getFirebaseEnvRecord } from "@/lib/firebase/config";

/**
 * Administrative shell + authorization gate (Phase 5A/5B.1C). Authorization is
 * decided by the server (`getAdminContext`); this component only renders
 * loading/denied states without leaking protected content. No public
 * admin registration exists — bootstrap is a server-side script only.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  const t = useTranslations("auth.admin");
  const router = useRouter();
  const pathname = usePathname();
  const { status, user } = useAuth();

  const [context, setContext] = useState<AdminContext | null>(null);
  const [deniedReason, setDeniedReason] = useState<"permission-denied" | "unavailable" | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileNavRef = useRef<HTMLDivElement>(null);

  const isAdminLoginRoute = pathname.endsWith("/admin/login");

  useEffect(() => {
    if (isAdminLoginRoute) {
      return;
    }
    if (status === "unauthenticated") {
      // Admin areas always use the localized admin login (F-05).
      router.replace("/admin/login");
      return;
    }
    if (status === "error") {
      // Auth-state failure: render-time unavailable panel below. Never
      // redirect to login (that would loop account → login → account).
      return;
    }
    if (status !== "authenticated" && status !== "verification-required") {
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const adminContext = await getAdminContext();
        if (!cancelled) {
          setContext(adminContext);
          setDeniedReason(null);
        }
      } catch (caught) {
        if (!cancelled) {
          setDeniedReason(
            accountErrorCode(caught) === "permission-denied" ? "permission-denied" : "unavailable",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [status, router, user?.uid, isAdminLoginRoute, reloadKey]);

  // Roles without admin.overview (editor/reviewer) land on their permitted
  // curriculum workspace instead of an overview error page (F-04).
  useEffect(() => {
    if (!context) return;
    const onOverview =
      pathname === "/en/admin" || pathname === "/hi/admin" || pathname.endsWith("/admin");
    if (onOverview && !context.permissions.includes("admin.overview")) {
      router.replace("/admin/curriculum-explorer");
    }
  }, [context, pathname, router]);

  // Mobile drawer: Escape closes and returns focus to the menu button;
  // opening moves focus to the first nav item (F-12).
  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
        mobileMenuButtonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    mobileNavRef.current?.querySelector<HTMLElement>("a, button")?.focus();
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen]);

  async function handleLogout() {
    await signOutCurrentUser().catch(() => undefined);
    router.push("/");
  }

  // The admin login page renders bare (inside AuthCardShell) — no shell guard.
  if (pathname.endsWith("/admin/login")) {
    return <>{children}</>;
  }

  if (status === "error") {
    return (
      <GuardPanel message={t("unavailable")}>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className={buttonStyles({ size: "md" })}
        >
          {t("retry")}
        </button>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className={buttonStyles({ variant: "secondary", size: "md" })}
        >
          {t("logout")}
        </button>
      </GuardPanel>
    );
  }

  if (status === "initializing" || loading) {
    return (
      <div aria-busy="true" role="status" className="min-h-dvh bg-surface-muted/40 px-4 py-10">
        <p className="text-sm font-semibold text-muted">{t("loading")}</p>
        <div className="mt-4 h-64 animate-pulse rounded-2xl bg-surface-muted" />
      </div>
    );
  }

  if (status === "verification-required") {
    return (
      <GuardPanel message={t("verifyFirst")}>
        <Link href="/verify-email" className={buttonStyles({ size: "md" })}>
          {t("verifyCta")}
        </Link>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className={buttonStyles({ variant: "secondary", size: "md" })}
        >
          {t("logout")}
        </button>
      </GuardPanel>
    );
  }

  if (deniedReason || !context) {
    return (
      <GuardPanel message={deniedReason === "unavailable" ? t("unavailable") : t("denied")}>
        {deniedReason === "unavailable" ? (
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setReloadKey((key) => key + 1);
            }}
            className={buttonStyles({ size: "md" })}
          >
            {t("retry")}
          </button>
        ) : null}
        <Link href="/account" className={buttonStyles({ variant: "secondary", size: "md" })}>
          {t("openAccount")}
        </Link>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className={buttonStyles({ variant: "secondary", size: "md" })}
        >
          {t("logout")}
        </button>
      </GuardPanel>
    );
  }

  const navList = (
    <div className="space-y-4">
      {visibleAdminNavGroups(context.permissions).map((group) => (
        <div key={group.key}>
          {!collapsed ? (
            <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-muted">
              {t(`navGroups.${group.key}` as never)}
            </p>
          ) : null}
          <ul className="space-y-1">
            {group.items.map((item) => {
              const active =
                item.href === "/admin"
                  ? pathname === "/en/admin" ||
                    pathname === "/hi/admin" ||
                    pathname.endsWith("/admin")
                  : pathname.endsWith(item.href.replace(/^\//, ""));
              const label = t(`nav.${item.key}` as never);
              return (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    aria-label={collapsed ? label : undefined}
                    title={collapsed ? label : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-sm font-semibold transition-colors",
                      active
                        ? "bg-brand text-on-brand"
                        : "text-ink-soft hover:bg-surface-muted hover:text-ink",
                    )}
                  >
                    <Icon name={item.icon} size={18} className="shrink-0" />
                    {!collapsed ? <span className="min-w-0 flex-1 truncate">{label}</span> : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );

  return (
    <div className="flex min-h-dvh bg-surface-muted/40">
      {/* Desktop sidebar */}
      <aside
        aria-label={t("navLabel")}
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border bg-surface p-3 lg:flex",
          collapsed ? "w-[4.5rem]" : "w-64",
        )}
      >
        <div className="flex items-center justify-between gap-2 px-1 py-2">
          {collapsed ? <Logo compact /> : <Logo tagline={t("tagline")} />}
        </div>
        <nav className="mt-2 flex-1 overflow-y-auto">{navList}</nav>
        <button
          type="button"
          aria-expanded={!collapsed}
          onClick={() => setCollapsed((value) => !value)}
          className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-ink-soft hover:bg-surface-muted"
        >
          <Icon name={collapsed ? "chevron-right" : "chevron-left"} size={17} />
          {!collapsed ? t("collapse") : null}
        </button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur">
          <div className="flex min-h-[4rem] items-center gap-3 px-4 sm:px-6">
            <button
              ref={mobileMenuButtonRef}
              type="button"
              aria-expanded={mobileOpen}
              aria-controls="admin-mobile-nav"
              aria-label={t("openMenu")}
              onClick={() => setMobileOpen((value) => !value)}
              className="grid size-10 place-items-center rounded-lg border border-border bg-surface text-ink lg:hidden"
            >
              <Icon name={mobileOpen ? "close" : "menu"} size={20} />
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-base font-extrabold text-ink">
                {t("title")}
              </p>
              <p className="truncate text-xs text-muted">
                {context.role} · {context.uid.slice(0, 8)}…
              </p>
            </div>
            <Badge
              variant={
                getEnvironmentBadgeKind(getFirebaseCapabilities(getFirebaseEnvRecord())) ===
                "emulator"
                  ? "warning"
                  : "success"
              }
              className="hidden sm:inline-flex"
            >
              {t(
                `environment.${getEnvironmentBadgeKind(getFirebaseCapabilities(getFirebaseEnvRecord()))}` as never,
              )}
            </Badge>
            <LanguageSwitcher />
            <button
              type="button"
              onClick={() => void handleLogout()}
              className={buttonStyles({ variant: "secondary", size: "sm" })}
            >
              {t("logout")}
            </button>
          </div>
          {mobileOpen ? (
            <div
              ref={mobileNavRef}
              id="admin-mobile-nav"
              className="border-t border-border bg-surface px-4 py-3 lg:hidden"
            >
              <nav aria-label={t("navLabel")}>{navList}</nav>
            </div>
          ) : null}
        </header>
        <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}

function GuardPanel({ message, children }: { message: string; children: ReactNode }) {
  const t = useTranslations("auth.admin");
  return (
    <main id="main-content" className="mx-auto max-w-md px-4 py-16">
      <p className="font-display text-xl font-extrabold text-ink">{t("title")}</p>
      <p
        role="alert"
        className="mt-3 rounded-xl border border-warning/30 bg-warning-soft/70 px-4 py-3 text-sm font-semibold text-warning"
      >
        {message}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">{children}</div>
    </main>
  );
}
