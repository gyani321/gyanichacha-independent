"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { Icon, type IconName } from "@/components/ui/icons";

/**
 * Contributor Studio navigation (Phase 6.3B). Presentation only — every
 * contributor page still enforces scope/permission checks server-side.
 * The application page (/contributor/application) is linked for applicants
 * who have not been approved yet; ContributorGuard decides access.
 */
const ITEMS: readonly { href: string; key: string; icon: IconName }[] = [
  { href: "/contributor", key: "contributorTitle", icon: "dashboard" },
  { href: "/contributor/videos", key: "adminVideosTitle", icon: "video" },
  { href: "/contributor/notes", key: "adminNotesTitle", icon: "notebook" },
  { href: "/contributor/questions", key: "adminQuestionsTitle", icon: "quiz" },
  { href: "/contributor/submissions", key: "contributorSubmissionsTitle", icon: "layers" },
  { href: "/contributor/profile", key: "contributorProfileTitle", icon: "user" },
  { href: "/contributor/application", key: "contributorApplicationTitle", icon: "badge" },
];

export function ContributorNav({
  variant = "sidebar",
  onNavigate,
}: {
  variant?: "sidebar" | "pills";
  onNavigate?: () => void;
}) {
  const t = useTranslations("auth.pages");
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === "/contributor" ? pathname.endsWith("/contributor") : pathname.includes(href);

  if (variant === "pills") {
    return (
      <nav aria-label={t("contributorTitle")} className="overflow-x-auto px-2 py-2">
        <ul className="flex w-max gap-1">
          {ITEMS.map((item) => (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                onClick={onNavigate}
                className={cn(
                  "inline-flex min-h-9 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-brand",
                  isActive(item.href)
                    ? "bg-brand-soft text-brand-strong"
                    : "text-ink-soft hover:bg-surface-muted hover:text-ink",
                )}
              >
                <Icon name={item.icon} size={15} className="shrink-0" />
                {t(item.key as never)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    );
  }

  return (
    <nav aria-label={t("contributorTitle")} className="px-2 py-3">
      <ul className="space-y-0.5">
        {ITEMS.map((item) => {
          const active = isActive(item.href);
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
      <div className="mt-3 border-t border-border px-2.5 pt-3">
        <Link
          href="/account"
          onClick={onNavigate}
          className="flex min-h-10 items-center gap-2.5 rounded-md px-0 text-sm font-medium text-ink-soft transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-brand"
        >
          <Icon name="settings" size={16} className="shrink-0" />
          <span className="min-w-0 flex-1 truncate">{t("accountTitle")}</span>
        </Link>
      </div>
    </nav>
  );
}
