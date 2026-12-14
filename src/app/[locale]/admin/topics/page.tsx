import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { TopicsView } from "@/components/admin/chapter-topic-views";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.pages" });
  return { title: t("adminTopicsTitle"), robots: { index: false, follow: false } };
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ chapterId?: string }>;
}) {
  const sp = await searchParams;
  return <TopicsView initialChapterId={sp.chapterId} />;
}
