import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ReviewPublish } from "@/components/cms/review-publish";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.pages" });
  return { title: t("adminReviewPublishTitle"), robots: { index: false, follow: false } };
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ section?: string }>;
}) {
  const sp = await searchParams;
  return <ReviewPublish initialSection={sp.section} />;
}
