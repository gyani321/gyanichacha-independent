import { useTranslations } from "next-intl";
import type { StatusItemCopy } from "@/i18n/content";
import { Icon } from "@/components/ui/icons";

const STATUS_ICONS = ["dashboard", "layers", "parents", "lock"] as const;

export function StatusStrip() {
  const t = useTranslations("home.status");
  const items = t.raw("items") as StatusItemCopy[];

  return (
    <section
      aria-labelledby="project-status"
      className="border-t border-border bg-surface-muted/40"
    >
      <div className="container-page py-10">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <h2 id="project-status" className="font-display text-lg font-extrabold text-ink">
              {t("title")}
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted">{t("body")}</p>
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
            {items.map((item, index) => (
              <div key={item.label} className="flex items-start gap-2">
                <Icon
                  name={STATUS_ICONS[index] ?? "check"}
                  size={16}
                  className="mt-0.5 shrink-0 text-brand-strong"
                />
                <div>
                  <dt className="text-[0.65rem] font-semibold uppercase tracking-wide text-muted">
                    {item.label}
                  </dt>
                  <dd className="text-xs font-bold text-ink">{item.value}</dd>
                </div>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
