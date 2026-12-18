import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AssessmentsHome } from "@/components/learning/assessments-home";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.assessments" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default function Page() {
  return (
    <Suspense
      fallback={
        <div aria-busy="true" className="space-y-3">
          <div className="h-40 animate-pulse rounded-lg bg-surface-muted" />
        </div>
      }
    >
      <AssessmentsHome />
    </Suspense>
  );
}
