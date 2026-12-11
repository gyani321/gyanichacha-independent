import Link from "next/link";
import { buttonStyles } from "./button";
import { Icon } from "./icons";

export function ErrorState({
  title,
  body,
  retryLabel,
  retryHref,
}: {
  title: string;
  body: string;
  retryLabel: string;
  retryHref: string;
}) {
  return (
    <div className="rounded-card border border-danger/25 bg-danger-soft/50 p-6 sm:p-8">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-danger/10 text-danger">
          <Icon name="info" size={20} />
        </span>
        <div>
          <h2 className="font-display text-lg font-bold text-ink">{title}</h2>
          <p className="mt-1 text-sm leading-6 text-muted">{body}</p>
          <Link
            href={retryHref}
            className={buttonStyles({ variant: "secondary", size: "sm", className: "mt-4" })}
          >
            {retryLabel}
          </Link>
        </div>
      </div>
    </div>
  );
}
