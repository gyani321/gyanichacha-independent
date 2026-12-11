import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function SectionHeading({
  eyebrow,
  title,
  body,
  align = "left",
  tone = "default",
  id,
  className,
  children,
}: {
  eyebrow?: string;
  title: string;
  body?: string;
  align?: "left" | "center";
  tone?: "default" | "inverse";
  id?: string;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div className={cn("max-w-2xl", align === "center" && "mx-auto text-center", className)}>
      {eyebrow ? (
        <p
          className={cn(
            "text-xs font-bold uppercase tracking-[0.18em]",
            tone === "inverse" ? "text-white/75" : "text-brand-strong",
          )}
        >
          {eyebrow}
        </p>
      ) : null}
      <h2
        id={id}
        className={cn(
          "mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-4xl",
          tone === "inverse" ? "text-white" : "text-ink",
        )}
      >
        {title}
      </h2>
      {body ? (
        <p
          className={cn(
            "mt-3 text-base leading-7",
            tone === "inverse" ? "text-white/80" : "text-muted",
          )}
        >
          {body}
        </p>
      ) : null}
      {children}
    </div>
  );
}
