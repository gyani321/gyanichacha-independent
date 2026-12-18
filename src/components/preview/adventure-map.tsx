import { Icon } from "@/components/ui/icons";
import type { LearningPathItem, LearningPathState } from "@/components/ui/learning-path";
import { cn } from "@/lib/utils";

/** Checkpoint positions (percent) following the winding trail SVG below. */
const CHECKPOINTS = [
  { left: "10%", top: "72%", labelBelow: false },
  { left: "37%", top: "34%", labelBelow: true },
  { left: "63%", top: "68%", labelBelow: false },
  { left: "88%", top: "30%", labelBelow: true },
] as const;

const STATE_STYLES: Record<LearningPathState, string> = {
  done: "border-success bg-success text-white",
  current: "border-brand bg-brand text-on-brand",
  locked: "border-border-strong bg-surface text-muted",
};

/**
 * Illustrated adventure map for Classes 4–6. The winding trail, scenery and
 * checkpoint markers are positioned over one scaling SVG scene so the map
 * keeps its shape at every width. Checkpoints are real buttons with spoken
 * state labels, and a text list version of the same journey is provided
 * below for keyboard and screen-reader users who prefer it.
 */
export function AdventureMap({
  items,
  stateLabels,
  regionLabel,
  textToggleLabel,
  textListId,
}: {
  items: readonly LearningPathItem[];
  stateLabels: Record<LearningPathState, string>;
  regionLabel: string;
  textToggleLabel: string;
  textListId: string;
}) {
  return (
    <div className="mt-4">
      <div className="relative h-60 min-w-0 sm:h-64" role="group" aria-label={regionLabel}>
        <svg
          viewBox="0 0 800 260"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
          aria-hidden="true"
          focusable="false"
        >
          <ellipse cx="726" cy="34" rx="48" ry="22" fill="var(--color-accent-light)" />
          <ellipse cx="180" cy="36" rx="42" ry="13" fill="var(--color-surface)" opacity="0.85" />
          <ellipse cx="206" cy="28" rx="28" ry="11" fill="var(--color-surface)" opacity="0.85" />
          <ellipse cx="520" cy="30" rx="36" ry="11" fill="var(--color-surface)" opacity="0.7" />
          <path d="M0 214c120-38 240-38 360-8 140 34 280 22 440-16v70H0z" fill="var(--color-brand-soft)" />
          <path d="M0 236c160-30 320-24 480 0 110 16 220 8 320-14v38H0z" fill="var(--color-border-strong)" />
          <path
            d="M80 187C180 96 200 88 296 88c96 0 120 94 208 94 84 0 112-92 192-100"
            fill="none"
            stroke="var(--color-accent-soft)"
            strokeWidth="14"
            strokeLinecap="round"
          />
          <path
            d="M80 187C180 96 200 88 296 88c96 0 120 94 208 94 84 0 112-92 192-100"
            fill="none"
            stroke="var(--color-brand)"
            strokeWidth="4"
            strokeDasharray="1 16"
            strokeLinecap="round"
          />
          <g>
            <rect x="148" y="176" width="10" height="20" rx="4" fill="var(--color-accent-strong)" />
            <path d="M153 140l30 38h-60z" fill="var(--color-chart-2)" />
          </g>
          <g>
            <rect x="430" y="196" width="10" height="20" rx="4" fill="var(--color-accent-strong)" />
            <path d="M435 160l30 38h-60z" fill="var(--color-chart-2)" />
          </g>
          <g>
            <path d="M640 200l26-34 26 34z" fill="var(--color-accent)" />
            <path d="M666 178v22" stroke="var(--color-accent-strong)" strokeWidth="4" strokeLinecap="round" />
            <path d="M666 166l18 6-18 6z" fill="var(--color-brand)" />
          </g>
        </svg>

        {items.map((item, index) => {
          const point = CHECKPOINTS[index] ?? CHECKPOINTS[CHECKPOINTS.length - 1];
          if (!point) return null;
          return (
            <div
              key={item.label}
              className="absolute z-10"
              style={{ left: point.left, top: point.top, transform: "translate(-50%, -50%)" }}
            >
              <button
                type="button"
                aria-disabled="true"
                aria-label={`${item.label} — ${stateLabels[item.state]}`}
                aria-current={item.state === "current" ? "step" : undefined}
                className={cn(
                  "relative grid size-11 place-items-center rounded-full border-[3px] text-sm font-extrabold shadow-card sm:size-12",
                  STATE_STYLES[item.state],
                )}
              >
                {item.state === "current" ? (
                  <span
                    aria-hidden="true"
                    className="absolute -inset-2 rounded-full bg-brand/25 motion-safe:animate-ping"
                  />
                ) : null}
                <span className="relative">
                  {item.state === "done" ? <Icon name="check" size={19} /> : index + 1}
                </span>
              </button>
              <span
                aria-hidden="true"
                className={cn(
                  "absolute left-1/2 w-20 -translate-x-1/2 text-center",
                  point.labelBelow ? "top-full mt-1.5" : "bottom-full mb-1.5",
                )}
              >
                <span className="block truncate text-xs font-extrabold text-ink">{item.label}</span>
                <span
                  className={cn(
                    "block text-[0.62rem] font-bold",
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
            </div>
          );
        })}
      </div>

      <ul
        className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-semibold text-muted"
        aria-hidden="true"
      >
        {(Object.keys(stateLabels) as LearningPathState[]).map((state) => (
          <li key={state} className="flex items-center gap-1.5">
            <span className={cn("size-3 rounded-full border-2", STATE_STYLES[state])} />
            {stateLabels[state]}
          </li>
        ))}
      </ul>

      <details id={textListId} className="mt-4 rounded-xl border border-border bg-canvas">
        <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-bold text-brand-strong">
          {textToggleLabel}
        </summary>
        <ol className="space-y-2 px-3 pb-3">
          {items.map((item, index) => (
            <li key={item.label}>
              <a
                href="#young-adventures"
                aria-current={item.state === "current" ? "step" : undefined}
                className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-border bg-surface px-3 text-sm font-semibold text-ink"
              >
                <span>
                  {index + 1}. {item.label}
                </span>
                <span
                  className={cn(
                    "shrink-0 text-xs font-bold",
                    item.state === "done"
                      ? "text-success"
                      : item.state === "current"
                        ? "text-brand-strong"
                        : "text-muted",
                  )}
                >
                  {stateLabels[item.state]}
                </span>
              </a>
            </li>
          ))}
        </ol>
      </details>
    </div>
  );
}
