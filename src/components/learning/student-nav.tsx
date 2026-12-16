"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * Authenticated student navigation (Phase 6J). Rendered by the (student)
 * layout only — never shown in admin/contributor/auth-form contexts.
 */
export function StudentNav() {
  const t = useTranslations("auth.learning");
  const pathname = usePathname();
  const items = [
    { href: "/dashboard", label: t("navDashboard") },
    { href: "/subjects", label: t("navSubjects") },
    { href: "/bookmarks", label: t("navBookmarks") },
    { href: "/activity", label: t("navActivity") },
    { href: "/profile", label: t("navProfile") },
  ] as const;
  return (
    <nav aria-label={t("navSubjects")} className="border-b border-border bg-surface/70">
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
      </div>
    </nav>
  );
}
