import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant = "neutral" | "brand" | "warning";

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: "border-border bg-surface text-muted",
  brand: "border-indigo-200 bg-indigo-50 text-indigo-700",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
};

export function Badge({
  className,
  variant = "neutral",
  ...props
}: HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tracking-wide",
        VARIANT_CLASSES[variant],
        className,
      )}
      {...props}
    />
  );
}
