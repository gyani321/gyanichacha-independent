import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ContentStudio } from "@/components/cms/content-studio";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.pages" });
  return { title: t("adminNotesTitle"), robots: { index: false, follow: false } };
}

/** Legacy route preserved (Phase 5J.4): renders the unified Content Studio
 *  on the Notes & resources tab — no more tripled managers/filters. */
export default function Page() {
  return <ContentStudio initialTab="notes" />;
}
