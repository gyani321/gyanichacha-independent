"use client";

import { cloneElement, useId, type ReactElement } from "react";
import { cn } from "@/lib/utils";

export interface TooltipProps {
  readonly label: string;
  readonly children: ReactElement<{ "aria-describedby"?: string }>;
  readonly className?: string;
}

/**
 * Accessible CSS tooltip. The trigger keeps its own semantics; the description
 * is exposed through `aria-describedby` and only becomes visible on hover or
 * keyboard focus. No JavaScript state is required.
 */
export function Tooltip({ label, children, className }: TooltipProps) {
  const id = useId();
  const trigger = cloneElement(children, {
    "aria-describedby": [children.props["aria-describedby"], id].filter(Boolean).join(" "),
  });

  return (
    <span className={cn("group relative inline-flex", className)}>
      {trigger}
      <span
        role="tooltip"
        id={id}
        className="pointer-events-none absolute left-1/2 top-full z-50 mt-2 w-max max-w-56 -translate-x-1/2 rounded-lg bg-ink px-3 py-2 text-xs font-medium leading-5 text-white opacity-0 shadow-raised transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100"
      >
        {label}
      </span>
    </span>
  );
}
