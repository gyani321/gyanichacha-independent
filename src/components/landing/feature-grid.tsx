import { useTranslations } from "next-intl";
import { PLATFORM_FEATURES } from "@/config";
import { Icon } from "@/components/ui/icons";
import { SectionHeading } from "@/components/ui/section-heading";
import { StatusBadge } from "@/components/ui/status-badge";

export function FeatureGrid() {
  const t = useTranslations("home.features");
  const tc = useTranslations("common");
  const counts = {
    available: PLATFORM_FEATURES.filter((feature) => feature.status === "available").length,
    inDevelopment: PLATFORM_FEATURES.filter((feature) => feature.status === "inDevelopment").length,
    planned: PLATFORM_FEATURES.filter((feature) => feature.status === "planned").length,
  };

  return (
    <section id="features" className="section-pad border-y border-border bg-surface">
      <div className="container-page">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading eyebrow={t("eyebrow")} title={t("title")} body={t("body")} />
          <dl className="grid grid-cols-3 gap-2 sm:gap-3">
            <div className="rounded-xl border border-border bg-canvas px-3 py-2">
              <dt className="text-[0.65rem] font-bold uppercase tracking-wide text-muted">
                {tc("available")}
              </dt>
              <dd className="font-display text-xl font-extrabold text-success">
                {counts.available}
              </dd>
            </div>
            <div className="rounded-xl border border-border bg-canvas px-3 py-2">
              <dt className="text-[0.65rem] font-bold uppercase tracking-wide text-muted">
                {tc("inDevelopment")}
              </dt>
              <dd className="font-display text-xl font-extrabold text-accent-strong">
                {counts.inDevelopment}
              </dd>
            </div>
            <div className="rounded-xl border border-border bg-canvas px-3 py-2">
              <dt className="text-[0.65rem] font-bold uppercase tracking-wide text-muted">
                {tc("planned")}
              </dt>
              <dd className="font-display text-xl font-extrabold text-ink-soft">
                {counts.planned}
              </dd>
            </div>
          </dl>
        </div>

        <ul className="mt-10 grid gap-px overflow-hidden rounded-card border border-border bg-border sm:grid-cols-2">
          {PLATFORM_FEATURES.map((feature) => (
            <li key={feature.id} className="bg-surface p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand-strong">
                  <Icon name={feature.icon} size={20} />
                </span>
                <StatusBadge status={feature.status} />
              </div>
              <h3 className="mt-4 font-display text-base font-bold tracking-tight text-ink">
                {t(`items.${feature.id}.title`)}
              </h3>
              <p className="mt-1.5 text-sm leading-6 text-muted">{t(`items.${feature.id}.body`)}</p>
            </li>
          ))}
        </ul>

        <p className="mt-4 max-w-3xl text-xs leading-5 text-muted">{t("footnote")}</p>
      </div>
    </section>
  );
}
