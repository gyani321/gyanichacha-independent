import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ReviewPublish } from "@/components/cms/review-publish";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.pages" });
  return { title: t("adminPublishingTitle"), robots: { index: false, follow: false } };
}

/** Legacy route preserved (Phase 5J.4): unified Review & Publish, approved section. */
export default function Page() {
  return <ReviewPublish initialSection="approved" />;
}
