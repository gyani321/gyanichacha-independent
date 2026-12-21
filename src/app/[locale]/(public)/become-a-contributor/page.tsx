import {publicMeta} from "@/config/indexing";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonStyles } from "@/components/ui/button";
import { ContributorRegisterLink } from "@/components/cms/contributor-register-link";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.pages" });
  return publicMeta(locale,"/become-a-contributor",t("becomeContributorTitle"),locale==="hi"?"पाठ्य सामग्री के योगदान की प्रक्रिया।":"How to contribute curriculum materials.");
}

export default async function Page() {
  const t = await getTranslations("auth.cms.contributor");
  return (
    <section className="mx-auto max-w-3xl space-y-5 px-4 py-10">
      <h1 className="font-display text-3xl font-extrabold text-ink">{t("becomeTitle")}</h1>
      <p className="leading-7 text-ink-soft">{t("becomeBody")}</p>
      <ul className="list-disc space-y-2 pl-6 leading-7 text-ink-soft">
        <li>{t("becomePoint1")}</li>
        <li>{t("becomePoint2")}</li>
        <li>{t("becomePoint3")}</li>
      </ul>
      <p className="text-sm leading-6 text-muted">{t("attestationNote")}</p>
      <div className="flex flex-wrap gap-2">
        <Link href="/contributor/application" className={buttonStyles({ size: "lg" })}>
          {t("applyCta")}
        </Link>
        <ContributorRegisterLink label={t("createAccountCta")} />
      </div>
    </section>
  );
}
