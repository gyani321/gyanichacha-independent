import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { APP_NAME } from "@/config";
import { Icon } from "@/components/ui/icons";

export function Hero() {
  const t = useTranslations("home.hero");
  return (
    <section className="academic-hero">
      <div className="container-page">
        <p className="eyebrow">{t("label")}</p>
        <h1 lang="en">{APP_NAME}</h1>
        <p className="promise">
          {t("title")}
          <br />
          {t.rich("range", { em: (chunks) => <em>{chunks}</em> })}
        </p>
        <p className="mt-4 hero-description leading-relaxed">{t("body")}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link className="action bg-accent-strong" href="/login">
            {t("signIn")} <Icon name="arrow-right" size={18} />
          </Link>
          <Link className="action border border-current" href="/#classes">
            {t("explore")}
          </Link>
        </div>
        <p id="project-status" className="mt-4 text-sm text-brand-soft">
          {t("notice")}
        </p>
      </div>
    </section>
  );
}
