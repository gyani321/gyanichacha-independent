import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Mascot } from "@/components/brand/mascot";
import { buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";

export function FinalCta() {
  const t = useTranslations("home.cta");

  return (
    <section className="pb-16 pt-2 sm:pb-20">
      <div className="container-page">
        <div className="relative overflow-hidden rounded-[2rem] bg-brand-strong px-6 py-10 text-white sm:px-10 sm:py-12">
          <div
            aria-hidden="true"
            className="surface-dots pointer-events-none absolute inset-0 opacity-[0.18]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 right-1/3 size-56 rounded-full bg-accent/20 blur-2xl"
          />
          <div className="relative grid items-center gap-8 lg:grid-cols-[1.25fr_0.75fr]">
            <div>
              <h2 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
                {t("title")}
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-7 text-white/80 sm:text-base">
                {t("body")}
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/preview"
                  className={buttonStyles({ variant: "secondary", size: "md" })}
                >
                  {t("primary")}
                  <Icon name="arrow-right" size={17} />
                </Link>
                <Link
                  href="/#faq"
                  className={buttonStyles({
                    variant: "ghost",
                    size: "md",
                    className: "text-white hover:bg-white/10",
                  })}
                >
                  {t("secondary")}
                </Link>
              </div>
            </div>

            <div className="mx-auto w-40 sm:w-48 lg:ml-auto">
              <Mascot
                expression="celebration"
                decorative={false}
                alt={t("mascotAlt")}
                className="drop-shadow-[0_16px_24px_rgba(0,0,0,0.28)]"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
