import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Icon, type IconName } from "./icons";

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "brand",
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: IconName;
  tone?: "brand" | "success" | "accent" | "neutral";
  className?: string;
}) {
  const toneClasses = {
    brand: "bg-brand-soft text-brand-strong",
    success: "bg-success-soft text-success",
    accent: "bg-accent-soft text-accent-strong",
    neutral: "bg-surface-muted text-ink-soft",
  }[tone];

  return (
    <div className={cn("rounded-card border border-border bg-surface p-4 shadow-card", className)}>
      <div className="flex items-center gap-2.5">
        {icon ? (
          <span className={cn("grid size-8 place-items-center rounded-lg", toneClasses)}>
            <Icon name={icon} size={18} />
          </span>
        ) : null}
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      </div>
      <p className="mt-2 font-display text-2xl font-extrabold tracking-tight text-ink">{value}</p>
      {hint ? <p className="mt-1 text-xs leading-5 text-muted">{hint}</p> : null}
    </div>
  );
}
