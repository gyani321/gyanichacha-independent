import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Icon, type IconName } from "./icons";

export function EmptyState({
  icon = "book",
  title,
  body,
  action,
  className,
}: {
  icon?: IconName;
  title: string;
  body: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-card border border-dashed border-border-strong bg-surface/60 p-8 text-center",
        className,
      )}
    >
      <span className="mx-auto grid size-12 place-items-center rounded-full bg-brand-soft text-brand-strong">
        <Icon name={icon} size={22} />
      </span>
      <h3 className="mt-4 font-display text-lg font-bold text-ink">{title}</h3>
      <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-muted">{body}</p>
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}
