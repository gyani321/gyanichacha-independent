import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ProfileSettings } from "@/components/dashboard/profile-settings";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.pages" });
  return { title: t("profileTitle"), robots: { index: false, follow: false } };
}

/**
 * Student profile & settings (Phase 6.1: moved from the (auth) group into
 * (student); URL unchanged at /[locale]/profile. No auth card/split-screen
 * chrome — the student layout provides navigation and full width.
 */
export default async function Page() {
  const t = await getTranslations("auth.pages");
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
          {t("profileTitle")}
        </h1>
        <p className="mt-1 text-sm leading-6 text-muted">{t("profileSubtitle")}</p>
      </div>
      <Suspense
        fallback={
          <div aria-busy="true" className="space-y-3">
            <div className="h-40 animate-pulse rounded-2xl bg-surface-muted" />
          </div>
        }
      >
        <ProfileSettings />
      </Suspense>
    </div>
  );
}
