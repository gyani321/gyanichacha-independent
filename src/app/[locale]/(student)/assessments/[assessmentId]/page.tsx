import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AssessmentTaker } from "@/components/learning/assessment-taker";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.assessments" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

async function Inner({
  params,
}: {
  params: Promise<{ locale: string; assessmentId: string }>;
}) {
  const { assessmentId } = await params;
  return <AssessmentTaker assessmentId={decodeURIComponent(assessmentId)} />;
}

export default function Page({
  params,
}: {
  params: Promise<{ locale: string; assessmentId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div aria-busy="true" className="h-64 animate-pulse rounded-lg bg-surface-muted" />
      }
    >
      <Inner params={params} />
    </Suspense>
  );
}
