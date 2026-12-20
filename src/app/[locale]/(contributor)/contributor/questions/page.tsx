import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ContributorGuard } from "@/components/cms/contributor-guard";
import { ContributorLibrary } from "@/components/cms/contributor-library";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.pages" });
  return { title: t("adminQuestionsTitle"), robots: { index: false, follow: false } };
}

export default function Page() {
  return (
    <ContributorGuard>
      <ContributorLibrary questions />
    </ContributorGuard>
  );
}
