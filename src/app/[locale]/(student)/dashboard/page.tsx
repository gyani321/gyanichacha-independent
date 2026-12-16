import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PersonalizedDashboard } from "@/components/dashboard/personalized-dashboard";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.pages" });
  return { title: t("dashboardTitle"), robots: { index: false, follow: false } };
}

/**
 * Authenticated student dashboard (Phase 6.1: moved from the (auth) group
 * into (student) so it renders in the full-width student application
 * layout — URL unchanged at /[locale]/dashboard).
 */
export default function Page() {
  return (
    <Suspense
      fallback={
        <div aria-busy="true" className="space-y-3">
          <div className="h-40 animate-pulse rounded-2xl bg-surface-muted" />
        </div>
      }
    >
      <PersonalizedDashboard />
    </Suspense>
  );
}
