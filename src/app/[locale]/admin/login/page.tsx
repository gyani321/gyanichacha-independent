import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AuthCardShell } from "@/components/auth/auth-ui";
import { LoginForm } from "@/components/auth/login-form";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.pages" });
  return { title: t("adminLoginTitle"), robots: { index: false, follow: false } };
}

export default async function Page() {
  const t = await getTranslations("auth.pages");
  return (
    <AuthCardShell title={t("adminLoginTitle")} subtitle={t("adminLoginSubtitle")}>
      <LoginForm afterLoginPath="/admin" />
    </AuthCardShell>
  );
}
