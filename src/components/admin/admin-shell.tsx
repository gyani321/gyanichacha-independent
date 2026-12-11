"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { Icon, type IconName } from "@/components/ui/icons";
import { useAuth } from "@/components/auth/auth-provider";
import { getAdminContext, type AdminContext } from "@/services/accounts/admin-service";
import { accountErrorCode } from "@/services/accounts/account-service";
import { signOutCurrentUser } from "@/services/auth";
import { cn } from "@/lib/utils";

interface NavItem {
  readonly key: string;
  readonly href?: string;
  readonly icon: IconName;
  readonly implemented: boolean;
}

const NAV_ITEMS: readonly NavItem[] = [
  { key: "overview", href: "/admin", icon: "dashboard", implemented: true },
  { key: "users", href: "/admin/users", icon: "parents", implemented: true },
  { key: "boards", href: "/admin/boards", icon: "globe", implemented: true },
  { key: "classes", href: "/admin/classes", icon: "book", implemented: true },
  { key: "streams", href: "/admin/streams", icon: "layers", implemented: true },
  { key: "subjects", href: "/admin/subjects", icon: "sparkles", implemented: true },
  { key: "curriculum", href: "/admin/curriculum", icon: "notebook", implemented: true },
  { key: "chapters", icon: "notebook", implemented: false },
  { key: "videos", icon: "video", implemented: false },
  { key: "notes", icon: "notebook", implemented: false },
  { key: "questions", icon: "quiz", implemented: false },
  { key: "review", icon: "check", implemented: false },
  { key: "import", icon: "layers", implemented: false },
  { key: "auditLogs", href: "/admin/audit-logs", icon: "clock", implemented: true },
  { key: "settings", icon: "dashboard", implemented: false },
];

/**
 * Administrative shell + authorization gate (Phase 5A). Authorization is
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
  const [denied, setDenied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAdminLoginRoute = pathname.endsWith("/admin/login");

  useEffect(() => {
    if (isAdminLoginRoute) {
      return;
    }
    if (status === "unauthenticated" || status === "error") {
      router.replace("/login");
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
          setDenied(false);
        }
      } catch (caught) {
        if (!cancelled) {
          setDenied(accountErrorCode(caught) === "permission-denied");
          if (accountErrorCode(caught) !== "permission-denied") {
            setDenied(true);
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [status, router, user?.uid, isAdminLoginRoute]);

  async function handleLogout() {
    await signOutCurrentUser().catch(() => undefined);
    router.push("/");
  }

  // The admin login page renders bare (inside AuthCardShell) — no shell guard.
  if (pathname.endsWith("/admin/login")) {
    return <>{children}</>;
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
      </GuardPanel>
    );
  }

  if (denied || !context) {
    return (
      <GuardPanel message={t("denied")}>
        <Link href="/account" className={buttonStyles({ variant: "secondary", size: "md" })}>
          {t("openAccount")}
        </Link>
      </GuardPanel>
    );
  }

  const navList = (
    <ul className="space-y-1">
      {NAV_ITEMS.map((item) => {
        const active = item.href
          ? item.href === "/admin"
            ? pathname === "/en/admin" || pathname === "/hi/admin" || pathname.endsWith("/admin")
            : pathname.endsWith(item.href.replace(/^\//, ""))
          : false;
        const label = t(`nav.${item.key}` as never);
        const content = (
          <>
            <Icon name={item.icon} size={18} className="shrink-0" />
            {!collapsed ? <span className="min-w-0 flex-1 truncate">{label}</span> : null}
            {!collapsed && !item.implemented ? (
              <Badge variant="neutral">{t("comingSoon")}</Badge>
            ) : null}
          </>
        );
        return (
          <li key={item.key}>
            {item.implemented && item.href ? (
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-sm font-semibold transition-colors",
                  active
                    ? "bg-brand text-on-brand"
                    : "text-ink-soft hover:bg-surface-muted hover:text-ink",
                )}
              >
                {content}
              </Link>
            ) : (
              <span
                aria-disabled="true"
                title={label}
                className="flex min-h-11 cursor-not-allowed items-center gap-2.5 rounded-lg px-3 text-sm font-semibold text-muted/70"
              >
                {content}
              </span>
            )}
          </li>
        );
      })}
    </ul>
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
              type="button"
              aria-expanded={mobileOpen}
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
            <Badge variant="warning" className="hidden sm:inline-flex">
              {t("devBadge")}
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
            <div className="border-t border-border bg-surface px-4 py-3 lg:hidden">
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
