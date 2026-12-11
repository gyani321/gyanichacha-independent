import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant =
  "neutral" | "brand" | "accent" | "success" | "warning" | "danger" | "outline" | "preview";

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: "border-border bg-surface-muted text-ink-soft",
  brand: "border-brand/25 bg-brand-soft text-brand-strong",
  accent: "border-accent/40 bg-accent-soft text-accent-strong",
  success: "border-success/25 bg-success-soft text-success",
  warning: "border-warning/30 bg-warning-soft text-warning",
  danger: "border-danger/25 bg-danger-soft text-danger",
  outline: "border-border-strong bg-transparent text-ink-soft",
  preview: "border-brand/30 bg-brand-soft text-brand-strong",
};

export function Badge({
  className,
  variant = "neutral",
  ...props
}: HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold tracking-wide",
        VARIANT_CLASSES[variant],
        className,
      )}
      {...props}
    />
  );
}
