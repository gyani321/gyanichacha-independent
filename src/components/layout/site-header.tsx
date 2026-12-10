import Link from "next/link";
import { APP_NAME } from "@/config";
import { Badge } from "@/components/ui/badge";

export function SiteHeader() {
  return (
    <header className="border-b border-border bg-surface/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
        <Link href="/" className="inline-flex items-center gap-3 rounded-lg">
          <span
            aria-hidden="true"
            className="grid size-9 place-items-center rounded-xl bg-brand text-sm font-black text-white"
          >
            G
          </span>
          <span className="flex flex-col">
            <span className="text-base font-bold tracking-tight text-ink">{APP_NAME}</span>
            <span className="text-xs text-muted">Learning platform</span>
          </span>
        </Link>
        <Badge variant="warning">Development preview</Badge>
      </div>
    </header>
  );
}
