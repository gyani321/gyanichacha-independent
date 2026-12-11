import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { BoardsManager } from "@/components/admin/curriculum-views";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.pages" });
  return { title: t("adminBoardsTitle"), robots: { index: false, follow: false } };
}

export default function Page() {
  return <BoardsManager />;
}
