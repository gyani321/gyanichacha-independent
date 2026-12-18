import { useTranslations } from "next-intl";
import type { Grade } from "@/types";
import { CHAMPION_MASTERY, getChampionLeaderboard } from "@/data/preview/dashboard-data";
import { AchievementBadge } from "@/components/ui/achievement-badge";
import { Icon } from "@/components/ui/icons";
import { ProgressBar } from "@/components/ui/progress";
import { StatCard } from "@/components/ui/stat-card";
import { XpDisplay } from "@/components/ui/xp-display";
import { PreviewFooter } from "../preview-footer";
import { PreviewNav, type PreviewNavItem } from "../preview-nav";
import { PreviewProfile } from "../preview-profile";
import { SubjectSupportBadge } from "../subject-support-badge";

/**
 * Knowledge Champions (Classes 7–9): a modern mastery dashboard with a
 * persistent sidebar, XP levels and an explicitly synthetic leaderboard.
 */
export function KnowledgeChampionDashboard({ grade }: { grade: Grade }) {
  const t = useTranslations("preview.dashboards.champions");
  const tn = useTranslations("preview.nav");
  const tp = useTranslations("preview.panels");
  const td = useTranslations("preview.demo");
  const tc = useTranslations("common");

  const navItems: PreviewNavItem[] = [
    { id: "champion-continue", label: tn("continue"), icon: "book" },
    { id: "champion-mastery", label: tn("mastery"), icon: "chart" },
    { id: "champion-rewards", label: tn("rewards"), icon: "trophy" },
    { id: "champion-challenge", label: tn("challenge"), icon: "target" },
    { id: "champion-leaderboard", label: tn("leaderboard"), icon: "star" },
    { id: "champion-schedule", label: tn("schedule"), icon: "calendar" },
  ];

  const badges = t.raw("badges") as string[];
  const schedule = t.raw("schedule") as string[];
  const leaderboard = getChampionLeaderboard();
  const average = Math.round(
    CHAMPION_MASTERY.reduce((total, subject) => total + subject.progress, 0) /
      CHAMPION_MASTERY.length,
  );

  return (
    <div className="mx-auto w-full max-w-[84rem] px-4 py-6 sm:px-6 sm:py-8">
      <div className="grid gap-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <PreviewNav
            variant="sidebar"
            navLabel={tc("mainNav")}
            items={navItems}
            profile={<PreviewProfile grade={grade} />}
            notifications={td("notifications")}
            notificationBody={td("notificationBody")}
            demoNote={t("demoNote")}
          />
        </aside>

        <div className="min-w-0">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
                {t("welcome")}
              </h1>
              <p className="mt-1 text-sm text-muted">{t("welcomeBody")}</p>
            </div>
            <span className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-bold text-brand-strong">
              {tc("previewNotice")}
            </span>
          </header>

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <StatCard
              label={tp("masteryAverage")}
              value={`${average}%`}
              hint={t("masteryTitle")}
              icon="chart"
              className="sm:col-span-2"
            />
            <StatCard
              label={t("level")}
              value={t("xpValue")}
              hint={t("xpNext")}
              icon="sparkles"
              tone="accent"
            />
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
            <div className="min-w-0 space-y-4">
              <section
                id="champion-continue"
                className="min-w-0 rounded-card border border-border bg-surface p-5 shadow-card"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-muted">
                      {t("continueTitle")}
                    </p>
                    <h2 className="mt-1 font-display text-lg font-extrabold text-ink">
                      {t("continueLesson")}
                    </h2>
                    <p className="text-xs text-muted">{t("continueMeta")}</p>
                  </div>
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-strong">
                    <Icon name="math" size={20} />
                  </span>
                </div>
                <ProgressBar label={tp("progress")} value={62} valueLabel="62%" className="mt-4" />
                <button
                  type="button"
                  aria-disabled="true"
                  className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-bold text-on-brand"
                >
                  {t("continueCta")}
                  <Icon name="arrow-right" size={16} />
                </button>
              </section>

              <section
                id="champion-mastery"
                className="min-w-0 rounded-card border border-border bg-surface p-5 shadow-card"
              >
                <h2 className="font-display text-lg font-extrabold text-ink">
                  {t("masteryTitle")}
                </h2>
                <p className="mt-1 text-xs leading-5 text-muted">{td("subjectsNote")}</p>
                <div className="mt-4 space-y-4">
                  {CHAMPION_MASTERY.map((subject) => (
                    <div key={subject.id} className="min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                        <span className="text-sm font-semibold text-ink-soft">
                          {t(`mastery.${subject.nameKey}`)}
                        </span>
                        <span className="flex items-center gap-2">
                          <SubjectSupportBadge grade={grade} subject={subject.nameKey} />
                          <span className="text-xs font-bold tabular-nums text-muted">
                            {subject.progress}%
                          </span>
                        </span>
                      </div>
                      <ProgressBar
                        label={t(`mastery.${subject.nameKey}`)}
                        value={subject.progress}
                        valueLabel={`${subject.progress}%`}
                        tone={subject.nameKey === "science" ? "success" : "brand"}
                        hideLabel
                        className="mt-1.5"
                      />
                    </div>
                  ))}
                </div>
              </section>

              <section
                id="champion-leaderboard"
                className="min-w-0 rounded-card border border-border bg-surface p-5 shadow-card"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-display text-lg font-extrabold text-ink">
                    {t("leaderboardTitle")}
                  </h2>
                  <span className="rounded-md bg-warning-soft px-2 py-0.5 text-[0.65rem] font-bold text-warning">
                    {tc("demoData")}
                  </span>
                </div>

                {/* Compact top-three podium. Presentational summary of the
                    table below, so it is hidden from assistive tech and the
                    table remains the single accessible version. */}
                <div className="mt-5 grid grid-cols-3 items-end gap-2 sm:gap-3" aria-hidden="true">
                  {[leaderboard[1], leaderboard[0], leaderboard[2]].map((row, position) => {
                    if (!row) return null;
                    const rank = position === 1 ? 1 : position === 0 ? 2 : 3;
                    return (
                      <div key={row.key} className="flex min-w-0 flex-col items-center text-center">
                        {rank === 1 ? (
                          <Icon name="trophy" size={20} className="text-accent-strong" />
                        ) : null}
                        <span className="mt-1 w-full truncate text-xs font-extrabold text-ink">
                          {row.demo ? t("you") : t(`nicknames.${row.key}`)}
                        </span>
                        <span className="text-[0.68rem] font-bold tabular-nums text-muted">
                          {row.xp.toLocaleString("en-IN")} XP
                        </span>
                        <div
                          className={
                            rank === 1
                              ? "mt-2 grid h-20 w-full place-items-start justify-items-center rounded-t-xl border border-accent-strong/30 bg-accent-strong pt-2 font-display text-xl font-extrabold text-on-accent sm:h-24"
                              : rank === 2
                                ? "mt-2 grid h-14 w-full place-items-start justify-items-center rounded-t-xl border border-brand/30 bg-brand-soft pt-2 font-display text-lg font-extrabold text-brand-strong sm:h-16"
                                : "mt-2 grid h-10 w-full place-items-start justify-items-center rounded-t-xl border border-border bg-surface-muted pt-2 font-display text-base font-extrabold text-muted sm:h-12"
                          }
                        >
                          {rank}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 min-w-0 overflow-x-auto">
                  <table className="w-full min-w-[18rem] border-collapse text-left text-sm">
                    <caption className="sr-only">{t("leaderboardNote")}</caption>
                    <thead>
                      <tr className="border-b border-border text-[0.68rem] uppercase tracking-wide text-muted">
                        <th scope="col" className="py-2 pr-2 font-bold">
                          {t("rank")}
                        </th>
                        <th scope="col" className="py-2 pr-2 font-bold">
                          {t("learner")}
                        </th>
                        <th scope="col" className="py-2 text-right font-bold">
                          {t("xp")}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaderboard.map((row, index) => (
                        <tr
                          key={row.key}
                          className={
                            row.demo
                              ? "bg-brand-soft/70 font-bold text-brand-strong"
                              : "border-b border-border/70 last:border-0"
                          }
                        >
                          <td className="py-2 pl-2 pr-2 tabular-nums text-muted">{index + 1}</td>
                          <td className="py-2 pr-2 font-semibold text-ink">
                            {row.demo ? t("you") : t(`nicknames.${row.key}`)}
                          </td>
                          <td className="py-2 pr-2 text-right font-bold tabular-nums text-ink-soft">
                            {row.xp.toLocaleString("en-IN")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-2 text-[0.68rem] leading-5 text-muted">{t("leaderboardNote")}</p>
              </section>
            </div>

            <div className="min-w-0 space-y-4">
              <section className="min-w-0 rounded-card border border-border bg-surface p-5 shadow-card">
                <h2 className="font-display text-base font-extrabold text-ink">{t("xpTitle")}</h2>
                <XpDisplay
                  levelLabel={t("level")}
                  xpLabel={t("xpValue")}
                  nextLabel={t("xpNext")}
                  percent={82}
                  progressLabel={tp("progress")}
                />
              </section>

              <section
                id="champion-rewards"
                className="min-w-0 rounded-card border border-border bg-surface p-5 shadow-card"
              >
                <h2 className="font-display text-base font-extrabold text-ink">
                  {t("badgesTitle")}
                </h2>
                <div className="mt-3 space-y-2">
                  {badges.map((badge, index) => (
                    <AchievementBadge
                      key={badge}
                      label={badge}
                      icon={index === 1 ? "science" : index === 2 ? "clock" : "badge"}
                      unlocked={index !== 2}
                    />
                  ))}
                </div>
              </section>

              <section
                id="champion-challenge"
                className="min-w-0 rounded-card border border-accent/35 bg-accent-soft/60 p-5"
              >
                <p className="text-xs font-bold uppercase tracking-wide text-accent-strong">
                  {t("challengeTitle")}
                </p>
                <h2 className="mt-1 font-display text-base font-extrabold text-ink">
                  {t("challengeName")}
                </h2>
                <p className="mt-1 text-xs leading-5 text-muted">{t("challengeBody")}</p>
                <p className="mt-3 text-xs font-extrabold text-accent-strong">
                  {t("challengeProgress")}
                </p>
                <ul className="mt-2 flex gap-1.5" aria-hidden="true">
                  {[0, 1, 2, 3, 4].map((day) => (
                    <li
                      key={day}
                      className={
                        day < 3
                          ? "grid size-8 place-items-center rounded-full bg-accent-strong text-on-accent"
                          : "grid size-8 place-items-center rounded-full border border-accent/40 bg-surface text-accent-strong"
                      }
                    >
                      {day < 3 ? <Icon name="check" size={15} /> : day + 1}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  aria-disabled="true"
                  className="mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-accent/40 bg-surface px-3 text-xs font-bold text-accent-strong"
                >
                  {t("challengeCta")}
                </button>
              </section>

              <section
                id="champion-schedule"
                className="min-w-0 rounded-card border border-border bg-surface p-5 shadow-card"
              >
                <h2 className="font-display text-base font-extrabold text-ink">
                  {t("scheduleTitle")}
                </h2>
                <ul className="mt-3 space-y-2">
                  {schedule.map((item) => (
                    <li key={item} className="flex items-center gap-2.5 text-sm text-ink-soft">
                      <span
                        className="size-1.5 shrink-0 rounded-full bg-brand"
                        aria-hidden="true"
                      />
                      {item}
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>

          <PreviewFooter />
        </div>
      </div>
    </div>
  );
}
