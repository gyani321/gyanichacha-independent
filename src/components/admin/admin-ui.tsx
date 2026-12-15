"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { AuthErrorAlert } from "@/components/auth/auth-ui";
import { cn } from "@/lib/utils";

/**
 * Shared administrative layout patterns (Phase 5J.4, Task 15): one page
 * header, consistent filter/empty/error/loading states, and an inline
 * two-step confirmation — so every admin surface reads the same way.
 * Presentation only: authorization remains server-side.
 */

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <h2 className="font-display text-xl font-extrabold text-ink">{title}</h2>
        {description ? (
          <p className="mt-1 max-w-3xl text-sm leading-6 text-muted">{description}</p>
        ) : null}
      </div>
      {action ? <div className="flex shrink-0 flex-wrap gap-2">{action}</div> : null}
    </div>
  );
}

export function LoadingSkeleton({ label }: { label?: string }) {
  const t = useTranslations("auth.cms.common");
  return (
    <div aria-busy="true" role="status" className="space-y-3">
      <p className="text-sm font-semibold text-muted">{label ?? t("loading")}</p>
      <div className="h-36 animate-pulse rounded-2xl bg-surface-muted" />
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  const tc = useTranslations("auth.cms.common");
  return (
    <div className="space-y-3">
      <AuthErrorAlert message={message} />
      {onRetry ? (
        <Button type="button" variant="secondary" size="md" onClick={onRetry}>
          {tc("retry")}
        </Button>
      ) : null}
    </div>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-surface px-4 py-10 text-center">
      <p className="font-display text-base font-extrabold text-ink">{title}</p>
      {hint ? <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted">{hint}</p> : null}
    </div>
  );
}

export function FilterLabel({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block text-sm font-semibold text-ink-soft">
      {label}
      <span className="mt-1 block">{children}</span>
    </label>
  );
}

export const adminSelectClass =
  "min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm font-semibold text-ink";
export const adminInputClass =
  "min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink";

/** Two-step inline confirmation (replaces window.confirm in admin flows). */
export function ConfirmInline({
  prompt,
  confirmLabel,
  busy,
  onConfirm,
  onCancel,
}: {
  prompt: string;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const tc = useTranslations("auth.curriculum.common");
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-bold text-warning">{prompt}</span>
      <Button type="button" variant="accent" size="sm" disabled={busy} onClick={onConfirm}>
        {confirmLabel}
      </Button>
      <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={onCancel}>
        {tc("cancel")}
      </Button>
    </span>
  );
}

export function SectionTitle({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <h3 className={cn("font-display text-base font-extrabold text-ink", className)}>{children}</h3>
  );
}
