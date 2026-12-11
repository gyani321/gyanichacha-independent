import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AuthCardShell } from "@/components/auth/auth-ui";
import { ProfileSettings } from "@/components/dashboard/profile-settings";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.pages" });
  return { title: t("profileTitle"), robots: { index: false, follow: false } };
}

export default async function Page() {
  const t = await getTranslations("auth.pages");
  return (
    <AuthCardShell title={t("profileTitle")} subtitle={t("profileSubtitle")}>
      <Suspense
        fallback={
          <div aria-busy="true" className="space-y-3">
            <div className="h-40 animate-pulse rounded-2xl bg-surface-muted" />
          </div>
        }
      >
        <ProfileSettings />
      </Suspense>
    </AuthCardShell>
  );
}
