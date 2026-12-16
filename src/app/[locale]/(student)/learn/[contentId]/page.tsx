import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LearningWorkspace } from "@/components/learning/learning-workspace";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.pages" });
  return { title: t("learnPageTitle"), robots: { index: false, follow: false } };
}

async function Inner({
  params,
}: {
  params: Promise<{ locale: string; contentId: string }>;
}) {
  const { contentId } = await params;
  return <LearningWorkspace contentId={decodeURIComponent(contentId)} />;
}

export default function Page({
  params,
}: {
  params: Promise<{ locale: string; contentId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div aria-busy="true" className="h-40 animate-pulse rounded-2xl bg-surface-muted" />
      }
    >
      <Inner params={params} />
    </Suspense>
  );
}
