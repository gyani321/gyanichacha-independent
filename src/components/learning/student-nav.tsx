"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { signOutCurrentUser } from "@/services/auth";
import { Icon, type IconName } from "@/components/ui/icons";

/**
 * Authenticated student navigation (Phase 6.3B): vertical list used by the
 * student application shell sidebar and mobile drawer. All destinations
 * are existing functional routes; logout uses the Auth service directly.
 */
export const STUDENT_NAV_ITEMS: readonly { href: string; key: string; icon: IconName }[] = [
  { href: "/dashboard", key: "navDashboard", icon: "dashboard" },
  { href: "/subjects", key: "navSubjects", icon: "book" },
  { href: "/assessments", key: "navAssessments", icon: "quiz" },
  { href: "/bookmarks", key: "navBookmarks", icon: "star" },
  { href: "/activity", key: "navActivity", icon: "chart" },
  { href: "/performance", key: "navPerformance", icon: "chart" },
  { href: "/reports", key: "navProgress", icon: "notebook" },
  { href: "/notifications", key: "navNotifications", icon: "layers" },
  { href: "/goals", key: "navLearning", icon: "star" },
  { href: "/assessments#assess-badges-title", key: "navAchievements", icon: "star" },
  { href: "/tutor", key: "navTutor", icon: "notebook" },
  { href: "/membership", key:"navMembership",icon:"star" },
  { href: "/profile", key: "navProfile", icon: "user" },
  { href: "/account", key: "navAccount", icon: "settings" },
];

export function isStudentNavActive(pathname: string, href: string): boolean {
  return (
    pathname === href ||
    (href !== "/dashboard" && pathname.startsWith(`${href}/`)) ||
    (href === "/subjects" && pathname.startsWith("/learn"))
  );
}

export function StudentNav({ onNavigate }: { onNavigate?: () => void }) {
  const t = useTranslations("auth.learning");
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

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
    <div className="flex h-full flex-col">
      <nav aria-label={t("navLabel")} className="flex-1 overflow-y-auto px-2 py-3">
        <ul className="space-y-0.5">
          {STUDENT_NAV_ITEMS.map((item) => {
            const active = isStudentNavActive(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={onNavigate}
                  className={cn(
                    "flex min-h-10 items-center gap-2.5 rounded-md px-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand",
                    active
                      ? "bg-brand-soft text-brand-strong shadow-[inset_2px_0_0_0_var(--color-brand)]"
                      : "text-ink-soft hover:bg-surface-muted hover:text-ink",
                  )}
                >
                  <Icon name={item.icon} size={17} className="shrink-0" />
                  <span className="min-w-0 flex-1 truncate">{t(item.key as never)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="border-t border-border p-2">
        <button
          type="button"
          disabled={loggingOut}
          onClick={() => void handleLogout()}
          className="flex min-h-10 w-full items-center gap-2.5 rounded-md px-2.5 text-sm font-medium text-danger transition-colors hover:bg-danger-soft disabled:opacity-60"
        >
          <Icon name="logout" size={16} />
          {t("navLogout")}
        </button>
      </div>
    </div>
  );
}
