import { useTranslations } from "next-intl";
import { CHAMPION_DEMO_XP, DEMO_COINS } from "@/data/preview/dashboard-data";
import { AchievementBadge } from "@/components/ui/achievement-badge";
import { Icon } from "@/components/ui/icons";
import { SectionHeading } from "@/components/ui/section-heading";

export function LearnEarn() {
  const t = useTranslations("home.earn");
  const examples = t.raw("badgeExamples") as string[];

  return (
    <section id="earn" className="section-pad">
      <div className="container-page grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
        <div>
          <SectionHeading
            eyebrow={t("eyebrow")}
            title={t("title")}
            body={t("body")}
            className="mt-3 max-w-xl"
          />

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {[
              { title: t("xpTitle"), body: t("xpBody"), icon: "sparkles" as const },
              { title: t("coinsTitle"), body: t("coinsBody"), icon: "coins" as const },
              { title: t("badgesTitle"), body: t("badgesBody"), icon: "badge" as const },
            ].map((item) => (
              <div key={item.title} className="border-l-2 border-brand/30 pl-4">
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-ink">
                  <Icon name={item.icon} size={16} className="text-brand-strong" />
                  {item.title}
                </span>
                <p className="mt-1 text-xs leading-5 text-muted">{item.body}</p>
              </div>
            ))}
          </div>

          <p className="mt-6 max-w-xl rounded-xl border border-warning/25 bg-warning-soft/60 px-4 py-3 text-xs leading-5 text-warning">
            {t("disclaimer")}
          </p>
        </div>

        <div className="rounded-[1.75rem] border border-border bg-surface p-5 shadow-raised sm:p-7">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl bg-brand-soft p-4">
              <div className="flex items-center justify-between">
                <span className="grid size-10 place-items-center rounded-full bg-brand text-on-brand">
                  <Icon name="sparkles" size={19} />
                </span>
                <span className="font-display text-2xl font-extrabold text-brand-strong">
                  {CHAMPION_DEMO_XP.toLocaleString("en-IN")}
                </span>
              </div>
              <p className="mt-3 text-xs font-bold uppercase tracking-wide text-brand-strong">
                {t("xpTitle")}
              </p>
              <div className="mt-2 flex gap-1" aria-hidden="true">
                {[0, 1, 2, 3, 4].map((index) => (
                  <span
                    key={index}
                    className={
                      index < 3
                        ? "h-1.5 flex-1 rounded-full bg-brand"
                        : "h-1.5 flex-1 rounded-full bg-brand/20"
                    }
                  />
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-accent-soft p-4">
              <div className="flex items-center gap-2" aria-hidden="true">
                {[0, 1, 2].map((index) => (
                  <span
                    key={index}
                    className="grid size-7 place-items-center rounded-full border-2 border-accent-strong/40 bg-accent text-on-accent"
                    style={{ transform: `translateY(${index === 1 ? -5 : 0}px)` }}
                  >
                    <Icon name="star" size={12} />
                  </span>
                ))}
              </div>
              <p className="mt-4 font-display text-xl font-extrabold text-accent-strong">
                {DEMO_COINS}
              </p>
              <p className="mt-1 text-xs font-bold uppercase tracking-wide text-accent-strong">
                {t("coinsTitle")}
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-border bg-canvas p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-muted">
              {t("badgesTitle")}
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {examples.map((label, index) => (
                <AchievementBadge
                  key={label}
                  label={label}
                  icon={index === 0 ? "star" : index === 1 ? "science" : "trophy"}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
