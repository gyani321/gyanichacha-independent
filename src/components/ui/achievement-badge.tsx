import { cn } from "@/lib/utils";
import { Icon, type IconName } from "./icons";

export function AchievementBadge({
  label,
  icon = "badge",
  unlocked = true,
  className,
}: {
  label: string;
  icon?: IconName;
  unlocked?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-xl border px-2.5 py-2 text-xs font-semibold",
        unlocked
          ? "border-accent/40 bg-accent-soft text-accent-strong"
          : "border-border bg-surface-muted text-muted",
        className,
      )}
    >
      <span
        className={cn(
          "grid size-7 shrink-0 place-items-center rounded-full",
          unlocked ? "bg-accent-strong text-on-accent" : "bg-border text-muted",
        )}
      >
        <Icon name={unlocked ? icon : "lock"} size={15} />
      </span>
      <span className="leading-4">{label}</span>
    </div>
  );
}
