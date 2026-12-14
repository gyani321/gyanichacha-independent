import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ReviewQueueView } from "@/components/cms/review-views";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.pages" });
  return { title: t("adminReviewTitle"), robots: { index: false, follow: false } };
}

export default function Page() {
  return <ReviewQueueView />;
}
