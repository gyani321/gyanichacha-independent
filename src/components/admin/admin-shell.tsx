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
  const [accountOpen, setAccountOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);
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

  // Account menu: close on outside click / Escape (Phase 6.3A shell).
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

  const navGroups = visibleAdminNavGroups(context.permissions);

  function renderNav(expanded: boolean) {
    return (
      <div className="space-y-4">
        {navGroups.map((group) => (
          <div key={group.key}>
            {expanded ? (
              <p className="px-2.5 pb-1.5 text-[11px] font-semibold tracking-wide text-muted uppercase">
                {t(`navGroups.${group.key}` as never)}
              </p>
            ) : null}
            <ul className="space-y-0.5">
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
                      aria-label={!expanded ? label : undefined}
                      title={!expanded ? label : undefined}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "flex min-h-9 items-center gap-2.5 rounded-md px-2.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand",
                        active
                          ? "bg-brand-soft text-brand-strong shadow-[inset_2px_0_0_0_var(--color-brand)]"
                          : "text-ink-soft hover:bg-surface-muted hover:text-ink",
                      )}
                    >
                      <Icon name={item.icon} size={17} className="shrink-0" />
                      {expanded ? <span className="min-w-0 flex-1 truncate">{label}</span> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    );
  }

  const currentNavItem = navGroups
    .flatMap((group) => group.items)
    .find((item) =>
      item.href === "/admin"
        ? pathname.endsWith("/admin")
        : pathname.endsWith(item.href.replace(/^\//, "")),
    );
  const initials = (user?.displayName || user?.email || context.role || "A")
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");

  const envKind = getEnvironmentBadgeKind(getFirebaseCapabilities(getFirebaseEnvRecord()));

  return (
    <div className="admin-shell flex min-h-dvh bg-canvas text-ink">
      {/* Desktop sidebar */}
      <aside
        aria-label={t("navLabel")}
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border bg-surface lg:flex",
          collapsed ? "w-[4.25rem]" : "w-64",
        )}
      >
        <div className="flex h-12 items-center border-b border-border px-3">
          {collapsed ? <Logo compact /> : <Logo tagline={t("tagline")} />}
        </div>
        <nav aria-label={t("navLabel")} className="flex-1 overflow-y-auto px-2 py-3">
          {renderNav(!collapsed)}
        </nav>
        <div className="border-t border-border p-2">
          <button
            type="button"
            aria-expanded={!collapsed}
            aria-label={t("collapse")}
            onClick={() => setCollapsed((value) => !value)}
            className="inline-flex min-h-9 w-full items-center gap-2 rounded-md px-2.5 text-[13px] font-medium text-ink-soft transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-brand"
          >
            <Icon name={collapsed ? "chevron-right" : "chevron-left"} size={16} />
            {!collapsed ? <span>{t("collapse")}</span> : null}
          </button>
        </div>
      </aside>

      {/* Mobile navigation drawer (Sheet pattern) */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label={t("navLabel")}>
          <button
            type="button"
            aria-label={t("openMenu")}
            onClick={() => {
              setMobileOpen(false);
              mobileMenuButtonRef.current?.focus();
            }}
            className="absolute inset-0 bg-black/40"
          />
          <div
            ref={mobileNavRef}
            id="admin-mobile-nav"
            className="relative flex h-full w-72 max-w-[85vw] flex-col bg-surface shadow-raised"
          >
            <div className="flex h-12 items-center justify-between border-b border-border px-3">
              <Logo tagline={t("tagline")} />
              <button
                type="button"
                aria-label={t("openMenu")}
                onClick={() => {
                  setMobileOpen(false);
                  mobileMenuButtonRef.current?.focus();
                }}
                className="grid size-9 place-items-center rounded-md text-ink-soft hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-brand"
              >
                <Icon name="close" size={18} />
              </button>
            </div>
            <nav aria-label={t("navLabel")} className="flex-1 overflow-y-auto px-2 py-3">
              {renderNav(true)}
            </nav>
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur">
          <div className="flex h-12 items-center gap-2 px-3 sm:px-5">
            <button
              ref={mobileMenuButtonRef}
              type="button"
              aria-expanded={mobileOpen}
              aria-controls="admin-mobile-nav"
              aria-label={t("openMenu")}
              onClick={() => setMobileOpen((value) => !value)}
              className="grid size-9 shrink-0 place-items-center rounded-md border border-border bg-surface text-ink focus-visible:outline-2 focus-visible:outline-brand lg:hidden"
            >
              <Icon name="menu" size={18} />
            </button>
            <nav aria-label="breadcrumb" className="min-w-0 flex-1 overflow-hidden">
              <ol className="flex items-center gap-1.5 text-sm">
                <li className="hidden shrink-0 font-medium text-muted md:block">{t("title")}</li>
                {currentNavItem && currentNavItem.href !== "/admin" ? (
                  <>
                    <li aria-hidden="true" className="hidden text-muted md:block">/</li>
                    <li aria-current="page" className="truncate font-semibold text-ink">
                      {t(`nav.${currentNavItem.key}` as never)}
                    </li>
                  </>
                ) : null}
              </ol>
            </nav>
            <Badge
              variant={envKind === "emulator" ? "warning" : "success"}
              className="hidden h-6 shrink-0 px-2 text-[11px] sm:inline-flex"
            >
              {t(`environment.${envKind}` as never)}
            </Badge>
            <LanguageSwitcher />
            <div ref={accountMenuRef} className="relative shrink-0">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={accountOpen}
                onClick={() => setAccountOpen((value) => !value)}
                className="flex min-h-9 items-center gap-2 rounded-md px-1.5 transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-brand"
              >
                <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-bold text-brand-strong">
                  {initials}
                </span>
                <span className="hidden min-w-0 text-left md:block">
                  <span className="block max-w-40 truncate text-[13px] leading-tight font-semibold text-ink">
                    {user?.displayName || user?.email || context.role}
                  </span>
                  <span className="block text-[11px] leading-tight text-muted">{context.role}</span>
                </span>
                <Icon
                  name="chevron-down"
                  size={15}
                  className={cn("shrink-0 text-muted transition-transform", accountOpen && "rotate-180")}
                />
              </button>
              {accountOpen ? (
                <div
                  role="menu"
                  aria-label={t("title")}
                  className="absolute right-0 z-50 mt-1.5 w-64 rounded-lg border border-border bg-surface p-1 shadow-raised"
                >
                  <div className="px-3 py-2">
                    <p className="truncate text-sm font-semibold text-ink">
                      {user?.displayName || user?.email || context.role}
                    </p>
                    {user?.email ? (
                      <p className="truncate text-xs text-muted">{user.email}</p>
                    ) : null}
                    <Badge variant="brand" className="mt-1.5">
                      {context.role}
                    </Badge>
                  </div>
                  <div className="border-t border-border pt-1">
                    <Link
                      href="/account"
                      role="menuitem"
                      onClick={() => setAccountOpen(false)}
                      className="flex min-h-9 items-center gap-2 rounded-md px-3 text-sm font-medium text-ink-soft transition-colors hover:bg-surface-muted hover:text-ink"
                    >
                      <Icon name="user" size={16} />
                      {t("openAccount")}
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => void handleLogout()}
                      className="flex min-h-9 w-full items-center gap-2 rounded-md px-3 text-left text-sm font-medium text-danger transition-colors hover:bg-danger-soft"
                    >
                      <Icon name="logout" size={16} />
                      {t("logout")}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </header>
        <main id="main-content" className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-5">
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
