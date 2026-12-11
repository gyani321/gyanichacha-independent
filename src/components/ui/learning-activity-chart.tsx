import { cn } from "@/lib/utils";

export interface ChartDatum {
  readonly label: string;
  readonly value: number;
  /** Optional formatted value for the visible label and screen-reader table. */
  readonly display?: string;
  /** Optional bar colour token; defaults cycle through the chart palette. */
  readonly tone?: "chart-1" | "chart-2" | "chart-3" | "chart-4";
}

const TONE_CLASSES: Record<NonNullable<ChartDatum["tone"]>, string> = {
  "chart-1": "bg-chart-1",
  "chart-2": "bg-chart-2",
  "chart-3": "bg-chart-3",
  "chart-4": "bg-chart-4",
};

const DEFAULT_TONES: readonly NonNullable<ChartDatum["tone"]>[] = [
  "chart-1",
  "chart-2",
  "chart-3",
  "chart-4",
];

/**
 * Accessible learning-activity chart. Bars sit in a definite-height flex
 * track (so percentage bar heights always resolve), every bar is labelled
 * with its value, and the same data is available as a real table for screen
 * readers. Colour is never the only carrier of meaning.
 */
export function LearningActivityChart({
  data,
  caption,
  className,
}: {
  data: readonly ChartDatum[];
  caption: string;
  className?: string;
}) {
  const max = Math.max(...data.map((item) => item.value), 1);

  return (
    <figure
      className={cn("rounded-card border border-border bg-surface p-4 shadow-card", className)}
    >
      <figcaption className="text-sm font-bold text-ink">{caption}</figcaption>
      <div className="mt-4 flex h-44 items-stretch gap-2" aria-hidden="true">
        {data.map((item, index) => {
          const height = Math.max(10, Math.round((item.value / max) * 100));
          const tone = item.tone ?? DEFAULT_TONES[index % DEFAULT_TONES.length] ?? "chart-4";
          return (
            <div key={item.label} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
              <span className="text-[0.65rem] font-bold tabular-nums text-muted">
                {item.display ?? item.value}
              </span>
              <span className="flex min-h-0 w-full flex-1 items-end justify-center border-b-2 border-border">
                <span
                  className={cn("w-full max-w-9 rounded-t-md", TONE_CLASSES[tone])}
                  style={{ height: `${height}%` }}
                />
              </span>
              <span className="line-clamp-2 w-full text-center text-[0.65rem] font-medium leading-3 text-muted [overflow-wrap:anywhere]">
                {item.label}
              </span>
            </div>
          );
        })}
      </div>
      <table className="sr-only">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Label</th>
            <th scope="col">Value</th>
          </tr>
        </thead>
        <tbody>
          {data.map((item) => (
            <tr key={item.label}>
              <th scope="row">{item.label}</th>
              <td>{item.display ?? item.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
