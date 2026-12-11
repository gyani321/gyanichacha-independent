"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";

export default function LocaleError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("common");

  return (
    <main id="main-content" className="container-page flex min-h-dvh flex-col justify-center py-16">
      <div className="mx-auto max-w-lg rounded-card border border-border bg-surface p-8 text-center shadow-card">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-danger-soft text-danger">
          <Icon name="info" size={24} />
        </span>
        <h1 className="mt-4 font-display text-2xl font-extrabold tracking-tight text-ink">
          {t("errorTitle")}
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted">{t("errorBody")}</p>
        <Button onClick={reset} className="mt-6">
          {t("tryAgain")}
          <Icon name="arrow-right" size={18} />
        </Button>
      </div>
    </main>
  );
}
