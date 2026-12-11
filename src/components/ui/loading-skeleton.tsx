import { cn } from "@/lib/utils";

/**
 * Layout-stable skeleton. It is announced once as a polite status, while the
 * individual blocks stay hidden from assistive technology.
 */
export function LoadingSkeleton({
  label,
  rows = 3,
  className,
}: {
  label: string;
  rows?: number;
  className?: string;
}) {
  return (
    <div role="status" aria-live="polite" className={cn("space-y-3", className)}>
      <span className="sr-only">{label}</span>
      <div className="h-5 w-2/5 animate-pulse rounded-md bg-surface-muted" aria-hidden="true" />
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="h-3 w-full animate-pulse rounded-md bg-surface-muted"
          style={{ width: `${92 - index * 12}%` }}
          aria-hidden="true"
        />
      ))}
    </div>
  );
}
