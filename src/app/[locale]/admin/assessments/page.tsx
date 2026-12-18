import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AssessmentsAdminView } from "@/components/admin/assessments-admin";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.assessments" });
  return { title: t("adminTitle"), robots: { index: false, follow: false } };
}

export default function Page() {
  return <AssessmentsAdminView />;
}
