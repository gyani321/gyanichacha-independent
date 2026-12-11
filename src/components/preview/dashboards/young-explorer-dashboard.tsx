import { useTranslations } from "next-intl";
import type { Grade } from "@/types";
import { YOUNG_EXPLORER_SUBJECTS } from "@/data/preview/dashboard-data";
import { Mascot } from "@/components/brand/mascot";
import { AchievementBadge } from "@/components/ui/achievement-badge";
import { Icon } from "@/components/ui/icons";
import type { LearningPathItem } from "@/components/ui/learning-path";
import { ProgressBar } from "@/components/ui/progress";
import { SubjectCard } from "@/components/ui/subject-card";
import { AdventureMap } from "../adventure-map";
import { SubjectSupportBadge } from "../subject-support-badge";
import { PreviewFooter } from "../preview-footer";
import { PreviewNav, type PreviewNavItem } from "../preview-nav";
import { PreviewProfile } from "../preview-profile";

/**
 * Young Explorers (Classes 4–6): a mission map with a trail, a badge
 * collection and a persistent but secondary navigation column.
 */
export function YoungExplorerDashboard({ grade }: { grade: Grade }) {
  const t = useTranslations("preview.dashboards.young");
  const tn = useTranslations("preview.nav");
  const tp = useTranslations("preview.panels");
  const td = useTranslations("preview.demo");
  const tc = useTranslations("common");
  const ts = useTranslations("subjects");

  const navItems: PreviewNavItem[] = [
    { id: "young-mission", label: tn("mission"), icon: "target" },
    { id: "young-adventures", label: tn("subjects"), icon: "map" },
    { id: "young-journey", label: tn("journey"), icon: "layers" },
    { id: "young-recent", label: tn("recent"), icon: "clock" },
  ];

  const journey = t.raw("journey") as string[];
  const pathItems: LearningPathItem[] = journey.map((label, index) => ({
    label,
    state: index < 1 ? "done" : index === 1 ? "current" : "locked",
  }));
  const stateLabels = {
    done: t("journeyDone"),
    current: t("journeyCurrent"),
    locked: t("journeyLocked"),
  };
  const recentItems = t.raw("recentItems") as string[];
  const badges = t.raw("badges") as string[];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="grid gap-5 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <PreviewNav
            variant="sidebar"
            navLabel={tc("mainNav")}
            items={navItems}
            profile={<PreviewProfile grade={grade} />}
            notifications={td("notifications")}
            notificationBody={td("notificationBody")}
            demoNote={td("note")}
          />
        </aside>

        <div className="min-w-0">
          <section
            id="young-mission"
            className="relative min-w-0 overflow-hidden rounded-[1.75rem] border border-border bg-surface p-5 shadow-card sm:p-7"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-accent-soft"
            />
            <div className="pointer-events-none absolute bottom-4 right-5 hidden w-24 lg:block xl:w-28">
              <Mascot expression="thinking" decorative className="opacity-95" />
            </div>
            <div className="relative">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-strong">
                {t("missionTitle")}
              </p>
              <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                {t("missionName")}
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-7 text-muted">{t("missionBody")}</p>

              <div className="mt-4 max-w-md rounded-xl border border-border bg-canvas p-4">
                <ProgressBar
                  label={t("missionProgress")}
                  value={2}
                  max={3}
                  valueLabel="2 / 3"
                  tone="success"
                />
                <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-muted">
                  <Icon name="map" size={15} className="text-brand-strong" />
                  {t("welcomeBody")}
                </div>
              </div>

              <button
                type="button"
                aria-disabled="true"
                className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-5 text-sm font-bold text-on-brand"
              >
                {t("missionCta")}
                <Icon name="arrow-right" size={17} />
              </button>
            </div>
          </section>

          <section id="young-adventures" className="mt-6 min-w-0">
            <h2 className="font-display text-lg font-extrabold tracking-tight text-ink">
              {t("adventuresTitle")}
            </h2>
            <p className="mt-1 max-w-xl text-xs leading-5 text-muted">{td("subjectsNote")}</p>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {YOUNG_EXPLORER_SUBJECTS.map((subject) => (
                <li key={subject.id} className="min-w-0">
                  <SubjectCard
                    variant="adventure"
                    title={ts(subject.nameKey)}
                    meta={tp("lessons", { count: subject.lessons })}
                    icon={subject.icon}
                    progress={subject.progress}
                    progressLabel={tp("progress")}
                    progressValueLabel={`${subject.progress}%`}
                    badge={<SubjectSupportBadge grade={grade} subject={subject.nameKey} />}
                  />
                </li>
              ))}
            </ul>
          </section>

          <section
            id="young-journey"
            className="mt-6 min-w-0 rounded-card border border-border bg-surface p-5 shadow-card"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold tracking-tight text-ink">
                {t("journeyTitle")}
              </h2>
              <span className="text-xs font-semibold text-muted">{t("continuedTitle")}</span>
            </div>
            <AdventureMap
              items={pathItems}
              stateLabels={stateLabels}
              regionLabel={t("journeyTitle")}
              textToggleLabel={t("mapTextToggle")}
              textListId="young-journey-text"
            />
          </section>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <section
              id="young-recent"
              className="min-w-0 rounded-card border border-border bg-surface p-5 shadow-card"
            >
              <h2 className="font-display text-base font-extrabold text-ink">{t("recentTitle")}</h2>
              <ul className="mt-3 space-y-2">
                {recentItems.map((item) => (
                  <li key={item} className="flex items-center gap-2.5 text-sm text-ink-soft">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-success-soft text-success">
                      <Icon name="check" size={14} />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </section>

            <section className="min-w-0 rounded-card border border-border bg-surface p-5 shadow-card">
              <h2 className="font-display text-base font-extrabold text-ink">
                {t("collectionTitle")}
              </h2>
              <div className="mt-3 space-y-2">
                {badges.map((badge, index) => (
                  <AchievementBadge
                    key={badge}
                    label={badge}
                    icon={index === 1 ? "star" : index === 2 ? "map" : "badge"}
                    unlocked={index < 2}
                  />
                ))}
              </div>
              <div className="mt-4 rounded-xl bg-brand-soft/60 p-3">
                <p className="text-xs font-bold text-brand-strong">{t("weekTitle")}</p>
                <ProgressBar
                  label={t("weekBody")}
                  value={4}
                  max={6}
                  valueLabel="4 / 6"
                  size="sm"
                  className="mt-2"
                />
              </div>
            </section>
          </div>

          <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-muted">
            <Icon name="lock" size={15} className="mt-0.5 shrink-0 text-brand-strong" />
            {t("privateNote")}
          </p>

          <PreviewFooter />
        </div>
      </div>
    </div>
  );
}
