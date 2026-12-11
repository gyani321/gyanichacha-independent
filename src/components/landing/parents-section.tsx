import { useTranslations } from "next-intl";
import type { ParentItemCopy } from "@/i18n/content";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icons";
import { ProgressBar } from "@/components/ui/progress";
import { SectionHeading } from "@/components/ui/section-heading";

const ITEM_ICONS = ["chart", "target", "layers", "lock", "coins"] as const;

export function ParentsSection() {
  const t = useTranslations("home.parents");
  const tc = useTranslations("common");
  const items = t.raw("items") as ParentItemCopy[];

  return (
    <section id="parents" className="section-pad border-y border-border bg-surface-muted/45">
      <div className="container-page grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
        <div>
          <SectionHeading eyebrow={t("eyebrow")} title={t("title")} body={t("body")} />
          <ul className="mt-7 grid gap-4 sm:grid-cols-2">
            {items.map((item, index) => (
              <li key={item.title} className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-surface text-brand-strong">
                  <Icon name={ITEM_ICONS[index] ?? "check"} size={18} />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-ink">{item.title}</h3>
                  <p className="mt-0.5 text-xs leading-5 text-muted">{item.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-[1.75rem] border border-border bg-surface p-5 shadow-raised sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-full bg-brand-soft text-brand-strong">
                <Icon name="parents" size={20} />
              </span>
              <div>
                <p className="font-display text-sm font-extrabold text-ink">{t("demoTitle")}</p>
                <p className="text-xs text-muted">{t("demoSubtitle")}</p>
              </div>
            </div>
            <Badge variant="neutral">{tc("demoData")}</Badge>
          </div>

          <div className="mt-5 space-y-4 rounded-xl border border-border bg-canvas p-4">
            <ProgressBar label={t("demoMath")} value={72} valueLabel="72%" tone="brand" />
            <ProgressBar label={t("demoScience")} value={64} valueLabel="64%" tone="success" />
          </div>

          <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3">
            <span className="flex items-center gap-2 text-sm font-semibold text-ink-soft">
              <Icon name="lock" size={16} className="text-muted" />
              {t("demoConsent")}
            </span>
            <Badge variant="outline">{t("demoConsentValue")}</Badge>
          </div>

          <p className="mt-3 text-[0.7rem] leading-5 text-muted">{t("demoNote")}</p>
        </div>
      </div>
    </section>
  );
}
