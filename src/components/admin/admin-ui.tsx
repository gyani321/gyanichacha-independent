"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { AuthErrorAlert } from "@/components/auth/auth-ui";
import { Icon } from "@/components/ui/icons";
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
      <div className="min-w-0 basis-full sm:flex-1">
        <h2 className="font-display text-lg font-bold tracking-tight text-ink">{title}</h2>
        {description ? (
          <p className="mt-1 max-w-3xl text-sm leading-6 text-muted">{description}</p>
        ) : null}
      </div>
      {action ? <div className="flex max-w-full shrink-0 flex-wrap gap-2">{action}</div> : null}
    </div>
  );
}

export function LoadingSkeleton({ label }: { label?: string }) {
  const t = useTranslations("auth.cms.common");
  return (
    <div aria-busy="true" role="status" className="space-y-3">
      <p className="text-sm font-semibold text-muted">{label ?? t("loading")}</p>
      <div className="h-36 animate-pulse rounded-lg bg-surface-muted" />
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
    <div className="rounded-lg border border-dashed border-border bg-surface px-4 py-8 text-center">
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
  "min-h-10 w-full rounded-md border border-border bg-surface px-2.5 text-sm font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand";
export const adminInputClass =
  "min-h-10 w-full rounded-md border border-border bg-surface px-2.5 text-sm text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand";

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
    <h3 className={cn("font-display text-base font-bold tracking-tight text-ink", className)}>{children}</h3>
  );
}

/**
 * Reusable compact admin data table (Phase 6.3A). Presentation only:
 * callers own data fetching (server/cursor pagination stays in services);
 * this component renders semantic table markup with a scrollable wrapper.
 */
export interface AdminColumn {
  readonly key: string;
  readonly label: string;
  readonly className?: string;
}

export const adminTableCellClass = "px-3 py-2.5 align-middle";
export const adminTableCellMutedClass = "px-3 py-2.5 align-middle text-muted";

export function AdminTable({
  columns,
  caption,
  children,
}: {
  columns: readonly AdminColumn[];
  caption?: string;
  children: ReactNode;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-surface shadow-card">
      <table className="w-full border-collapse text-sm">
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <thead>
          <tr className="border-b border-border bg-surface-muted/60">
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cn(
                  "px-3 py-2 text-left text-[11px] font-semibold tracking-wide text-muted uppercase",
                  column.className,
                )}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">{children}</tbody>
      </table>
    </div>
  );
}

/** Compact overflow menu for row secondary actions (keyboard accessible). */
export interface RowAction {
  readonly key: string;
  readonly label: string;
  readonly danger?: boolean;
  readonly disabled?: boolean;
  readonly onSelect: () => void;
}

export function RowActionsMenu({ label, items }: { label: string; items: readonly RowAction[] }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape"){setOpen(false);rootRef.current?.querySelector("button")?.focus();}
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (items.length === 0) return null;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((value) => !value)}
        className="grid size-8 place-items-center rounded-md text-ink-soft transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-brand"
      >
        <Icon name="more" size={16} />
      </button>
      {open ? (
        <div
          role="menu"
          aria-label={label}
          className="relative z-30 mt-1 min-w-44 rounded-lg border border-border bg-surface p-1 shadow-raised"
        >
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
              className={cn(
                "flex min-h-9 w-full items-center rounded-md px-2.5 text-left text-sm font-medium transition-colors hover:bg-surface-muted disabled:opacity-50",
                item.danger ? "text-danger" : "text-ink-soft",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
