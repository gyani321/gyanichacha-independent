import { useTranslations } from "next-intl";
import type { StepCopy } from "@/i18n/content";
import { Icon, type IconName } from "@/components/ui/icons";
import { SectionHeading } from "@/components/ui/section-heading";

const STEP_ICONS: readonly IconName[] = ["map", "book", "sparkles", "quiz", "chart", "trophy"];

const STEP_ACCENTS = ["border-t-brand", "border-t-accent", "border-t-success"] as const;

export function HowItWorks() {
  const t = useTranslations("home.how");
  const steps = t.raw("steps") as StepCopy[];

  return (
    <section id="how-it-works" className="section-pad">
      <div className="container-page">
        <SectionHeading eyebrow={t("eyebrow")} title={t("title")} body={t("body")} />

        <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className={`group relative rounded-card border border-border border-t-4 bg-surface p-5 shadow-card transition-colors hover:border-brand/35 ${STEP_ACCENTS[index % STEP_ACCENTS.length]}`}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand-strong">
                  <Icon name={STEP_ICONS[index] ?? "book"} size={21} />
                </span>
                <span
                  aria-hidden="true"
                  className="font-display text-2xl font-extrabold tracking-tight text-border-strong"
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
              </div>
              <h3 className="mt-4 font-display text-base font-bold tracking-tight text-ink">
                {step.title}
              </h3>
              <p className="mt-1.5 text-sm leading-6 text-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
