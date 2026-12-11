import { cn } from "@/lib/utils";

export type ProgressTone = "brand" | "success" | "accent" | "info";

const TONE_CLASSES: Record<ProgressTone, string> = {
  brand: "bg-brand",
  success: "bg-success",
  accent: "bg-accent-strong",
  info: "bg-chart-4",
};

export interface ProgressBarProps {
  readonly label: string;
  readonly value: number;
  readonly max?: number;
  /** Optional display value; defaults to a percentage when max is 100. */
  readonly valueLabel?: string;
  readonly tone?: ProgressTone;
  readonly size?: "sm" | "md";
  /** Hide the visible label row while keeping the accessible name. */
  readonly hideLabel?: boolean;
  readonly className?: string;
}

/**
 * Accessible progress indicator. The numeric value is present in text and in
 * ARIA attributes, so meaning never depends on the coloured bar alone.
 */
export function ProgressBar({
  label,
  value,
  max = 100,
  valueLabel,
  tone = "brand",
  size = "md",
  hideLabel = false,
  className,
}: ProgressBarProps) {
  const clamped = Math.min(Math.max(value, 0), max);
  const percent = max === 0 ? 0 : Math.round((clamped / max) * 100);
  const display = valueLabel ?? `${percent}%`;

  return (
    <div className={className}>
      <div className={hideLabel ? "sr-only" : "flex items-baseline justify-between gap-3"}>
        <span className="text-sm font-semibold text-ink-soft">{label}</span>
        <span className="text-xs font-bold tabular-nums text-muted">{display}</span>
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={clamped}
        aria-valuetext={`${label}: ${display}`}
        className={cn(
          "mt-2 w-full overflow-hidden rounded-full bg-surface-muted",
          size === "sm" ? "h-1.5" : "h-2.5",
        )}
      >
        <div
          aria-hidden="true"
          className={cn("h-full rounded-full transition-[width]", TONE_CLASSES[tone])}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
