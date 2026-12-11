import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Icon, type IconName } from "./icons";
import { ProgressBar } from "./progress";

export type SubjectCardVariant = "picture" | "adventure" | "dashboard";

export function SubjectCard({
  title,
  meta,
  icon,
  variant = "dashboard",
  progress,
  progressLabel,
  progressValueLabel,
  badge,
  className,
}: {
  title: string;
  meta?: string;
  icon: IconName;
  variant?: SubjectCardVariant;
  progress?: number;
  progressLabel?: string;
  progressValueLabel?: string;
  badge?: ReactNode;
  className?: string;
}) {
  if (variant === "picture") {
    return (
      <article
        className={cn(
          "flex flex-col items-center rounded-card border border-border bg-surface p-4 text-center shadow-card sm:p-5",
          className,
        )}
      >
        <span className="grid size-16 place-items-center rounded-2xl bg-brand-soft text-brand-strong sm:size-20">
          <Icon name={icon} size={32} />
        </span>
        <h3 className="mt-3 font-display text-base font-bold text-ink sm:text-lg">{title}</h3>
        {meta ? <p className="mt-0.5 text-xs font-medium text-muted">{meta}</p> : null}
        {badge ? <div className="mt-2">{badge}</div> : null}
        {typeof progress === "number" ? (
          <ProgressBar
            label={progressLabel ?? title}
            value={progress}
            valueLabel={progressValueLabel}
            size="sm"
            className="mt-4 w-full"
          />
        ) : null}
      </article>
    );
  }

  if (variant === "adventure") {
    return (
      <article
        className={cn(
          "flex items-center gap-3 rounded-card border border-border bg-surface p-4 shadow-card",
          className,
        )}
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-strong">
          <Icon name={icon} size={24} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-display text-sm font-bold text-ink">{title}</h3>
          {meta ? <p className="mt-0.5 text-xs text-muted">{meta}</p> : null}
          {badge ? <div className="mt-1.5">{badge}</div> : null}
          {typeof progress === "number" ? (
            <ProgressBar
              label={progressLabel ?? title}
              value={progress}
              valueLabel={progressValueLabel}
              size="sm"
              className="mt-2"
            />
          ) : null}
        </div>
      </article>
    );
  }

  return (
    <article
      className={cn("rounded-card border border-border bg-surface p-4 shadow-card", className)}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="grid size-9 place-items-center rounded-lg bg-brand-soft text-brand-strong">
          <Icon name={icon} size={19} />
        </span>
        {badge}
      </div>
      <h3 className="mt-3 font-display text-sm font-bold text-ink">{title}</h3>
      {meta ? <p className="mt-0.5 text-xs text-muted">{meta}</p> : null}
      {typeof progress === "number" ? (
        <ProgressBar
          label={progressLabel ?? title}
          value={progress}
          valueLabel={progressValueLabel}
          size="sm"
          className="mt-3"
        />
      ) : null}
    </article>
  );
}
