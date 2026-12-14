import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CurriculumExplorer } from "@/components/admin/curriculum-explorer";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.pages" });
  return { title: t("adminExplorerTitle"), robots: { index: false, follow: false } };
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ node?: string; board?: string }>;
}) {
  const sp = await searchParams;
  return <CurriculumExplorer initialNode={sp.node} initialBoard={sp.board} />;
}
