"use client";

import { useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

const NATIVE_LABELS: Record<Locale, { short: string; full: string }> = {
  en: { short: "EN", full: "English" },
  hi: { short: "हिं", full: "हिन्दी" },
};

export function LanguageSwitcher({ className }: { className?: string }) {
  const t = useTranslations("nav");
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function changeLocale(next: Locale) {
    if (next === locale) {
      return;
    }

    // next-intl's proxy stores the chosen locale in the NEXT_LOCALE cookie.
    const hash = window.location.hash;

    startTransition(() => {
      router.replace(`${pathname}${hash}`, { locale: next });
    });
  }

  return (
    <div
      role="group"
      aria-label={t("changeLanguage")}
      className={cn(
        "inline-flex items-center gap-0.5 rounded-lg border border-border bg-surface p-0.5",
        isPending && "opacity-70",
        className,
      )}
    >
      {routing.locales.map((item) => {
        const active = item === locale;
        const label = NATIVE_LABELS[item];

        return (
          <button
            key={item}
            type="button"
            onClick={() => changeLocale(item)}
            aria-pressed={active}
            aria-label={label.full}
            lang={item}
            className={cn(
              "min-h-8 min-w-8 rounded-md px-2 text-xs font-bold transition-colors",
              active
                ? "bg-brand text-on-brand"
                : "text-muted hover:bg-surface-muted hover:text-ink",
            )}
          >
            <span aria-hidden="true">{label.short}</span>
          </button>
        );
      })}
    </div>
  );
}
