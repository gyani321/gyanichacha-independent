import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { MySubjects } from "@/components/learning/my-subjects";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.pages" });
  return { title: t("subjectsPageTitle"), robots: { index: false, follow: false } };
}

export default function Page() {
  return (
    <Suspense
      fallback={
        <div aria-busy="true" className="h-40 animate-pulse rounded-2xl bg-surface-muted" />
      }
    >
      <MySubjects />
    </Suspense>
  );
}
