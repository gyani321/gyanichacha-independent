import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ContentStudio } from "@/components/cms/content-studio";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.pages" });
  return { title: t("adminContentStudioTitle"), robots: { index: false, follow: false } };
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; curriculumId?: string; chapterId?: string; topicId?: string }>;
}) {
  const sp = await searchParams;
  return (
    <ContentStudio
      initialTab={sp.tab}
      initialCurriculumId={sp.curriculumId}
      initialChapterId={sp.chapterId ?? null}
      initialTopicId={sp.topicId ?? null}
    />
  );
}
