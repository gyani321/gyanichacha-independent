import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AuthCardShell } from "@/components/auth/auth-ui";
import { RegisterForm } from "@/components/auth/register-form";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.pages" });
  return { title: t("registerTitle"), robots: { index: false, follow: false } };
}

export default async function Page() {
  const t = await getTranslations("auth.pages");
  return (
    <AuthCardShell title={t("registerTitle")} subtitle={t("registerSubtitle")}>
      <RegisterForm />
    </AuthCardShell>
  );
}
