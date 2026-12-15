import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ContentStudio } from "@/components/cms/content-studio";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.pages" });
  return { title: t("adminVideosTitle"), robots: { index: false, follow: false } };
}

/** Legacy route preserved (Phase 5J.4): unified Content Studio, Videos tab. */
export default function Page() {
  return <ContentStudio initialTab="video" />;
}
