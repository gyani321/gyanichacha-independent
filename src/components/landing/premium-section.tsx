import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icons";
import { SectionHeading } from "@/components/ui/section-heading";

export function PremiumSection() {
  const t = useTranslations("home.premium");
  const freeItems = t.raw("freeItems") as string[];
  const premiumItems = t.raw("premiumItems") as string[];

  return (
    <section id="premium" className="section-pad border-y border-border bg-surface">
      <div className="container-page">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading eyebrow={t("eyebrow")} title={t("title")} body={t("body")} />
          <Badge variant="warning" className="self-start">
            {t("badge")}
          </Badge>
        </div>

        <div className="mt-9 grid gap-5 lg:grid-cols-2">
          <div className="rounded-card border border-brand/35 bg-surface p-6 shadow-card">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-lg font-extrabold text-ink">{t("freeTitle")}</h3>
              <span className="grid size-7 place-items-center rounded-full bg-success-soft text-success">
                <Icon name="check" size={15} />
              </span>
            </div>
            <ul className="mt-5 space-y-3">
              {freeItems.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm leading-6 text-ink-soft">
                  <Icon name="check" size={17} className="mt-0.5 shrink-0 text-success" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-card border border-border bg-canvas p-6">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-lg font-extrabold text-ink">{t("premiumTitle")}</h3>
              <Icon name="lock" size={18} className="text-muted" />
            </div>
            <ul className="mt-5 space-y-3">
              {premiumItems.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm leading-6 text-muted">
                  <Icon name="sparkles" size={17} className="mt-0.5 shrink-0 text-accent-strong" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="mt-4 text-xs leading-5 text-muted">{t("note")}</p>
      </div>
    </section>
  );
}
