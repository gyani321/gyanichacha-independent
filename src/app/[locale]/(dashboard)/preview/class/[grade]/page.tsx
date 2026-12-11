import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { GRADE_IDS } from "@/types";
import { parseGrade } from "@/themes";
import { PreviewShell } from "@/components/preview/preview-shell";

export function generateStaticParams() {
  return GRADE_IDS.map((grade) => ({ grade: String(grade) }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; grade: string }>;
}): Promise<Metadata> {
  const { locale, grade: rawGrade } = await params;
  const grade = parseGrade(rawGrade);

  if (grade === null) {
    return { title: "Preview", robots: { index: false, follow: false } };
  }

  const t = await getTranslations({ locale, namespace: "preview" });
  const tc = await getTranslations({ locale, namespace: "common" });

  return {
    title: `${tc("class", { grade })} · ${t("metaTitle")}`,
    description: t("metaDescription"),
    alternates: { canonical: `/${locale}/preview/class/${grade}` },
    robots: { index: false, follow: false },
  };
}

export default async function ClassPreviewPage({ params }: { params: Promise<{ grade: string }> }) {
  const { grade: rawGrade } = await params;
  const grade = parseGrade(rawGrade);

  if (grade === null) {
    notFound();
  }

  return <PreviewShell grade={grade} />;
}
