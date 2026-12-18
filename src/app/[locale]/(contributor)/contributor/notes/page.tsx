import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ContributorGuard } from "@/components/cms/contributor-guard";
import { ContentManager } from "@/components/cms/content-manager";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.pages" });
  return { title: t("adminNotesTitle"), robots: { index: false, follow: false } };
}

export default function Page() {
  return (
    <ContributorGuard>
      <div className="space-y-8">
        <ContentManager type="note" />
        <ContentManager type="lesson" />
        <ContentManager type="resource" />
      </div>
    </ContributorGuard>
  );
}
