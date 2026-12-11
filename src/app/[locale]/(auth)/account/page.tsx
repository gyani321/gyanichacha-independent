import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AuthCardShell } from "@/components/auth/auth-ui";
import { AccountView } from "@/components/auth/account-view";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.pages" });
  return { title: t("accountTitle"), robots: { index: false, follow: false } };
}

export default async function Page() {
  const t = await getTranslations("auth.pages");
  return (
    <AuthCardShell title={t("accountTitle")} subtitle={t("accountSubtitle")}>
      <AccountView />
    </AuthCardShell>
  );
}
