import { useTranslations } from "next-intl";
import type { FaqCopy } from "@/i18n/content";
import { Icon } from "@/components/ui/icons";
import { SectionHeading } from "@/components/ui/section-heading";

export function FaqSection() {
  const t = useTranslations("home.faq");
  const items = t.raw("items") as FaqCopy[];

  return (
    <section id="faq" className="section-pad">
      <div className="container-page">
        <SectionHeading eyebrow={t("eyebrow")} title={t("title")} body={t("body")} align="center" />

        <div className="mx-auto mt-9 max-w-3xl divide-y divide-border rounded-card border border-border bg-surface">
          {items.map((item) => (
            <details key={item.question} className="group px-5 py-1 sm:px-6">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-sm font-bold text-ink marker:hidden [&::-webkit-details-marker]:hidden">
                <span className="font-display text-base leading-6">{item.question}</span>
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-muted text-brand-strong transition-transform duration-200 group-open:rotate-90">
                  <Icon name="chevron-right" size={16} />
                </span>
              </summary>
              <p className="pb-4 pr-10 text-sm leading-6 text-muted">{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
