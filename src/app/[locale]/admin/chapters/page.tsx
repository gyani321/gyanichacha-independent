import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ChaptersView } from "@/components/admin/chapter-topic-views";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.pages" });
  return { title: t("adminChaptersTitle"), robots: { index: false, follow: false } };
}

export default function Page() {
  return <ChaptersView />;
}
