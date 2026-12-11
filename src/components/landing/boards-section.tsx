import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icons";
import { SectionHeading } from "@/components/ui/section-heading";

export function BoardsSection() {
  const t = useTranslations("home.boards");
  const tc = useTranslations("common");

  const mvpRows = [
    { icon: "book" as const, value: t("mvpBoard") },
    { icon: "layers" as const, value: t("mvpClasses") },
    { icon: "math" as const, value: t("mvpSubjects") },
    { icon: "globe" as const, value: t("mvpLanguages") },
  ];

  const futureRows = [
    { icon: "book" as const, value: t("futureBoards") },
    { icon: "layers" as const, value: t("futureClasses") },
    { icon: "globe" as const, value: t("futureLanguages") },
  ];

  return (
    <section id="boards" className="section-pad">
      <div className="container-page">
        <SectionHeading eyebrow={t("eyebrow")} title={t("title")} body={t("body")} />

        <div className="mt-9 grid gap-5 lg:grid-cols-2">
          <div className="rounded-card border border-brand/30 bg-brand-soft/70 p-6">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-lg font-extrabold text-ink">{t("mvpTitle")}</h3>
              <Badge variant="warning">{tc("planned")}</Badge>
            </div>
            <ul className="mt-5 space-y-3">
              {mvpRows.map((row) => (
                <li key={row.value} className="flex items-center gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-brand-strong">
                    <Icon name={row.icon} size={16} />
                  </span>
                  <span className="text-sm font-semibold text-ink-soft">{row.value}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-card border border-border bg-surface p-6">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-lg font-extrabold text-ink">{t("futureTitle")}</h3>
              <Badge variant="neutral">{tc("planned")}</Badge>
            </div>
            <ul className="mt-5 space-y-3">
              {futureRows.map((row) => (
                <li key={row.value} className="flex items-center gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-muted text-muted">
                    <Icon name={row.icon} size={16} />
                  </span>
                  <span className="text-sm font-semibold text-muted">{row.value}</span>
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
