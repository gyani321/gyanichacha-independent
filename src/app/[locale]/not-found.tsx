import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import { buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("common");

  return {
    title: t("notFoundTitle"),
    robots: { index: false, follow: false },
  };
}

export default async function NotFound() {
  const t = await getTranslations("common");

  return (
    <main id="main-content" className="container-page flex min-h-dvh flex-col justify-center py-16">
      <div className="mx-auto max-w-lg text-center">
        <Logo className="justify-center" />
        <p className="mt-8 text-xs font-bold uppercase tracking-[0.2em] text-brand-strong">404</p>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          {t("notFoundTitle")}
        </h1>
        <p className="mt-3 text-base leading-7 text-muted">{t("notFoundBody")}</p>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/" className={buttonStyles({ variant: "primary", size: "md" })}>
            {t("backHome")}
            <Icon name="arrow-right" size={18} />
          </Link>
          <Link href="/preview" className={buttonStyles({ variant: "secondary", size: "md" })}>
            {t("openPreview")}
          </Link>
        </div>
      </div>
    </main>
  );
}
