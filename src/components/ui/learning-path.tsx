import { cn } from "@/lib/utils";
import { Icon } from "./icons";

export type LearningPathState = "done" | "current" | "locked";

export interface LearningPathItem {
  readonly label: string;
  readonly state: LearningPathState;
}

/**
 * Accessible learning path. The visual trail is decorative; the ordered list
 * carries full text labels and state for keyboard and screen-reader users.
 */
export function LearningPath({
  items,
  stateLabels,
  className,
}: {
  items: readonly LearningPathItem[];
  stateLabels: Record<LearningPathState, string>;
  className?: string;
}) {
  return (
    <ol className={cn("grid gap-3 sm:grid-cols-2 lg:grid-cols-4", className)}>
      {items.map((item, index) => (
        <li
          key={item.label}
          aria-current={item.state === "current" ? "step" : undefined}
          className={cn(
            "relative flex items-center gap-3 rounded-xl border p-3",
            item.state === "current"
              ? "border-brand bg-brand-soft"
              : item.state === "done"
                ? "border-success/30 bg-success-soft/50"
                : "border-border bg-surface",
          )}
        >
          <span
            className={cn(
              "grid size-8 shrink-0 place-items-center rounded-full text-xs font-extrabold",
              item.state === "done"
                ? "bg-success text-white"
                : item.state === "current"
                  ? "bg-brand text-on-brand"
                  : "bg-surface-muted text-muted",
            )}
            aria-hidden="true"
          >
            {item.state === "done" ? <Icon name="check" size={15} /> : index + 1}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold text-ink">{item.label}</span>
            <span
              className={cn(
                "block text-[0.68rem] font-semibold",
                item.state === "done"
                  ? "text-success"
                  : item.state === "current"
                    ? "text-brand-strong"
                    : "text-muted",
              )}
            >
              {stateLabels[item.state]}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}
