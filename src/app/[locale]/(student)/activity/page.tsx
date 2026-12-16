import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ActivityView } from "@/components/learning/activity-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.pages" });
  return { title: t("activityPageTitle"), robots: { index: false, follow: false } };
}

export default function Page() {
  return (
    <Suspense
      fallback={
        <div aria-busy="true" className="h-40 animate-pulse rounded-2xl bg-surface-muted" />
      }
    >
      <ActivityView />
    </Suspense>
  );
}
