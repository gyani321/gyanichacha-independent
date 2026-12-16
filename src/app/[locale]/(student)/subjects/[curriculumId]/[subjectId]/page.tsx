import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SubjectChapters } from "@/components/learning/subject-chapters";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.pages" });
  return { title: t("subjectPageTitle"), robots: { index: false, follow: false } };
}

async function Inner({
  params,
}: {
  params: Promise<{ locale: string; curriculumId: string; subjectId: string }>;
}) {
  const { curriculumId, subjectId } = await params;
  return <SubjectChapters curriculumId={curriculumId} subjectId={subjectId} />;
}

export default function Page({
  params,
}: {
  params: Promise<{ locale: string; curriculumId: string; subjectId: string }>;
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
