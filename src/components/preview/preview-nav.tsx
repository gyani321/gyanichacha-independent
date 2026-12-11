import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

export interface PreviewNavItem {
  readonly id: string;
  readonly label: string;
  readonly icon: IconName;
}

/**
 * Theme-specific navigation. `sidebar` is the desktop dashboard pattern;
 * `compact` is the narrower exam workspace; `top` is the child-friendly
 * horizontal pattern. The same anchors work with keyboard and touch.
 */
export function PreviewNav({
  items,
  variant,
  navLabel,
  profile,
  notifications,
  notificationBody,
  demoNote,
  className,
}: {
  items: readonly PreviewNavItem[];
  variant: "sidebar" | "compact" | "top";
  navLabel: string;
  profile?: ReactNode;
  notifications: string;
  notificationBody: string;
  demoNote: string;
  className?: string;
}) {
  const list = (
    <ul
      className={cn(
        variant === "top"
          ? "flex flex-wrap gap-2"
          : "flex flex-wrap gap-1 lg:block lg:space-y-1 lg:pb-0",
      )}
    >
      {items.map((item) => (
        <li key={item.id} className={variant === "top" ? "shrink-0" : undefined}>
          <a
            href={`#${item.id}`}
            className={cn(
              "flex items-center gap-2.5 rounded-lg text-sm font-semibold transition-colors",
              variant === "top"
                ? "min-h-10 border border-border bg-surface px-3 text-ink-soft hover:border-brand/40 hover:text-ink"
                : "min-h-10 px-3 text-ink-soft hover:bg-surface-muted hover:text-ink",
            )}
          >
            <Icon name={item.icon} size={17} className="shrink-0 text-brand-strong" />
            <span className="whitespace-nowrap">{item.label}</span>
          </a>
        </li>
      ))}
    </ul>
  );

  if (variant === "top") {
    return (
      <div
        className={cn("rounded-card border border-border bg-surface p-3 shadow-card", className)}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <nav aria-label={navLabel} className="min-w-0 flex-1">
            {list}
          </nav>
          {profile ? (
            <div className="min-w-0 border-t border-border pt-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
              {profile}
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      {profile ? (
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          {profile}
        </div>
      ) : null}
      <nav
        aria-label={navLabel}
        className="rounded-card border border-border bg-surface p-2 shadow-card"
      >
        {list}
      </nav>
      <div className="rounded-card border border-border bg-surface-muted/60 p-4">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-ink-soft">
          <Icon name="info" size={15} className="text-brand-strong" />
          {notifications}
        </p>
        <p className="mt-1.5 text-xs leading-5 text-muted">{notificationBody}</p>
      </div>
      <p className="px-1 text-[0.68rem] leading-5 text-muted">{demoNote}</p>
    </div>
  );
}
