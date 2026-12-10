import { APP_COPYRIGHT_YEAR, APP_NAME } from "@/config";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-6 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
        <p>
          © {APP_COPYRIGHT_YEAR} {APP_NAME}. All rights reserved.
        </p>
        <p>Development preview · No accounts, payments or student data collection.</p>
      </div>
    </footer>
  );
}
