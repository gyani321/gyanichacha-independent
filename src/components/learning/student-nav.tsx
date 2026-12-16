"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { signOutCurrentUser } from "@/services/auth";

/**
 * Authenticated student navigation (Phase 6J; account/logout added in
 * Phase 6.1). Rendered by the (student) layout only — never shown in
 * admin/contributor/auth-form contexts. Every item routes to an existing
 * functional page; logout uses the same Auth-service sign-out as /account.
 */
export function StudentNav() {
  const t = useTranslations("auth.learning");
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const items = [
    { href: "/dashboard", label: t("navDashboard") },
    { href: "/subjects", label: t("navSubjects") },
    { href: "/bookmarks", label: t("navBookmarks") },
    { href: "/activity", label: t("navActivity") },
    { href: "/profile", label: t("navProfile") },
    { href: "/account", label: t("navAccount") },
  ] as const;

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await signOutCurrentUser();
      router.push("/");
    } catch {
      setLoggingOut(false);
    }
  }

  return (
    <nav aria-label={t("navLabel")} className="border-b border-border bg-surface/70">
      <div className="container-page flex gap-1 overflow-x-auto py-2">
        {items.map((item) => {
          const active =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`)) ||
            (item.href === "/subjects" && pathname.startsWith("/learn"));
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 shrink-0 items-center rounded-full px-3.5 text-sm font-bold transition-colors",
                active
                  ? "bg-brand text-on-brand"
                  : "text-ink-soft hover:bg-surface-muted hover:text-ink",
              )}
            >
              {item.label}
            </Link>
          );
        })}
        <button
          type="button"
          disabled={loggingOut}
          onClick={() => void handleLogout()}
          className="ml-auto inline-flex min-h-11 shrink-0 items-center rounded-full px-3.5 text-sm font-bold text-danger transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-60"
        >
          {t("navLogout")}
        </button>
      </div>
    </nav>
  );
}
