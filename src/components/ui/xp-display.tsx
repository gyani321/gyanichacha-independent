import { ProgressBar } from "./progress";

export function XpDisplay({
  levelLabel,
  xpLabel,
  nextLabel,
  percent,
  progressLabel,
}: {
  levelLabel: string;
  xpLabel: string;
  nextLabel: string;
  percent: number;
  progressLabel: string;
}) {
  return (
    <div className="rounded-card border border-border bg-surface p-4 shadow-card">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-display text-lg font-extrabold text-ink">{levelLabel}</span>
        <span className="text-sm font-bold tabular-nums text-brand-strong">{xpLabel}</span>
      </div>
      <ProgressBar
        label={progressLabel}
        value={percent}
        valueLabel={`${percent}%`}
        tone="brand"
        size="sm"
        hideLabel
        className="mt-3"
      />
      <p className="mt-2 text-xs font-semibold text-muted">{nextLabel}</p>
    </div>
  );
}
