import { useTranslations } from "next-intl";
import type { Grade } from "@/types";
import type { TimetableRow } from "@/i18n/content";
import {
  ACHIEVER_CALENDAR_MOCK_DAYS,
  ACHIEVER_CALENDAR_STUDY_DAYS,
  ACHIEVER_MOCK_SCORES,
  ACHIEVER_SUBJECTS,
  ACHIEVER_WEAK_PROGRESS,
} from "@/data/preview/dashboard-data";
import { Icon } from "@/components/ui/icons";
import { LearningActivityChart } from "@/components/ui/learning-activity-chart";
import { ProgressBar } from "@/components/ui/progress";
import { StatCard } from "@/components/ui/stat-card";
import { PreviewFooter } from "../preview-footer";
import { PreviewNav, type PreviewNavItem } from "../preview-nav";
import { PreviewProfile } from "../preview-profile";
import { SubjectSupportBadge } from "../subject-support-badge";
import { cn } from "@/lib/utils";

/**
 * Future Achievers (Classes 10–12): a compact academic workspace. Information
 * is denser, navigation is a compact top bar, and no official exam date is
 * invented anywhere.
 */
export function FutureAchieverDashboard({ grade }: { grade: Grade }) {
  const t = useTranslations("preview.dashboards.achievers");
  const tn = useTranslations("preview.nav");
  const tp = useTranslations("preview.panels");
  const td = useTranslations("preview.demo");
  const tc = useTranslations("common");
  const ts = useTranslations("subjects");

  const navItems: PreviewNavItem[] = [
    { id: "achiever-progress", label: tn("progress"), icon: "chart" },
    { id: "achiever-timetable", label: tn("timetable"), icon: "calendar" },
    { id: "achiever-mock", label: tn("mock"), icon: "quiz" },
    { id: "achiever-revision", label: tn("revision"), icon: "target" },
    { id: "achiever-mistakes", label: tn("mistakes"), icon: "notebook" },
    { id: "achiever-career", label: tn("career"), icon: "briefcase" },
  ];

  const timetable = t.raw("timetable") as TimetableRow[];
  const mockLabels = t.raw("mockLabels") as string[];
  const priorities = t.raw("revision") as string[];
  const weakTopics = t.raw("weak") as string[];
  const careers = t.raw("career") as string[];
  const weekdays = useTranslations("preview").raw("days") as string[];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 sm:py-6">
      <PreviewNav
        variant="top"
        navLabel={tc("mainNav")}
        items={navItems}
        profile={<PreviewProfile grade={grade} />}
        notifications={td("notifications")}
        notificationBody={td("notificationBody")}
        demoNote={t("demoNote")}
      />

      <header className="mt-4 flex flex-wrap items-end justify-between gap-3 border-b border-border pb-4">
        <div>
          <p className="text-[0.68rem] font-bold uppercase tracking-[0.16em] text-brand-strong">
            {tc("previewNotice")}
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-ink">
            {t("welcome")}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {tc("class", { grade })} · {t("workspaceLabel")}
          </p>
          <p className="mt-1 max-w-xl text-xs leading-5 text-muted">{t("streamNote")}</p>
        </div>
        <p className="text-[0.68rem] font-semibold text-muted">{td("note")}</p>
      </header>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <StatCard label={t("stats.study")} value={t("studyValue")} icon="clock" />
        <StatCard label={t("stats.mock")} value={t("mockValue")} icon="quiz" tone="success" />
        <StatCard label={t("stats.tasks")} value={t("tasksValue")} icon="target" tone="accent" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <section
          id="achiever-timetable"
          className="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card"
        >
          <div className="flex items-start justify-between gap-2">
            <h2 className="font-display text-base font-extrabold text-ink">
              {t("timetableTitle")}
            </h2>
            <span className="text-[0.68rem] font-semibold text-muted">{t("timetableNote")}</span>
          </div>
          <div className="mt-3 min-w-0 overflow-x-auto">
            <table className="w-full min-w-[24rem] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border text-[0.68rem] uppercase tracking-wide text-muted">
                  <th scope="col" className="py-2 pr-3 font-bold">
                    {t("time")}
                  </th>
                  <th scope="col" className="py-2 pr-3 font-bold">
                    {t("subject")}
                  </th>
                  <th scope="col" className="py-2 font-bold">
                    {t("focus")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {timetable.map((row) => (
                  <tr key={row.time} className="border-b border-border/70 last:border-0">
                    <td className="whitespace-nowrap py-2.5 pr-3 font-semibold tabular-nums text-ink-soft">
                      {row.time}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-ink">{row.subject}</td>
                    <td className="py-2.5 text-muted">{row.focus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section
          id="achiever-progress"
          className="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card"
        >
          <h2 className="font-display text-base font-extrabold text-ink">{t("progressTitle")}</h2>
          <p className="mt-1 text-xs leading-5 text-muted">{td("subjectsNote")}</p>
          <div className="mt-3 space-y-3.5">
            {ACHIEVER_SUBJECTS.map((subject) => (
              <div key={subject.id} className="min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <span className="text-sm font-semibold text-ink-soft">{ts(subject.nameKey)}</span>
                  <span className="flex items-center gap-2">
                    <SubjectSupportBadge grade={grade} subject={subject.nameKey} />
                    <span className="text-xs font-bold tabular-nums text-muted">
                      {subject.progress}%
                    </span>
                  </span>
                </div>
                <ProgressBar
                  label={ts(subject.nameKey)}
                  value={subject.progress}
                  valueLabel={`${subject.progress}%`}
                  tone={subject.nameKey === "science" ? "success" : "brand"}
                  hideLabel
                  className="mt-1.5"
                />
              </div>
            ))}
          </div>
          <p className="mt-3 border-t border-border pt-2 text-[0.68rem] text-muted">
            {tp("masteryAverage")}
          </p>
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <section id="achiever-mock" className="min-w-0">
          <LearningActivityChart
            caption={t("mockTitle")}
            data={ACHIEVER_MOCK_SCORES.map((score, index) => ({
              label: mockLabels[index] ?? String(index + 1),
              value: score.value,
              display: `${score.value}%`,
            }))}
          />
          <p className="mt-2 text-[0.68rem] leading-5 text-muted">{t("mockNote")}</p>
        </section>

        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <section
            id="achiever-revision"
            className="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card"
          >
            <h2 className="font-display text-base font-extrabold text-ink">{t("revisionTitle")}</h2>
            <ol className="mt-3 space-y-2">
              {priorities.map((item, index) => (
                <li key={item} className="flex items-start gap-2 text-sm text-ink-soft">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-brand-soft text-[0.62rem] font-extrabold text-brand-strong">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1">{item}</span>
                  <span className="shrink-0 rounded-md bg-warning-soft px-1.5 py-0.5 text-[0.62rem] font-bold text-warning">
                    {t("focus")}
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <section className="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card">
            <h2 className="font-display text-base font-extrabold text-ink">{t("weakTitle")}</h2>
            <ul className="mt-3 space-y-2.5">
              {weakTopics.map((item, index) => {
                const confidence = ACHIEVER_WEAK_PROGRESS[index] ?? 50;
                return (
                  <li
                    key={item}
                    className="rounded-lg bg-warning-soft/60 px-2.5 py-2 text-xs text-warning"
                  >
                    <span className="flex items-start gap-2 font-semibold">
                      <Icon name="target" size={14} className="mt-0.5 shrink-0" />
                      <span className="min-w-0 flex-1">{item}</span>
                      <span className="shrink-0 font-bold tabular-nums">{confidence}%</span>
                    </span>
                    <ProgressBar
                      label={item}
                      value={confidence}
                      valueLabel={`${confidence}%`}
                      tone="accent"
                      size="sm"
                      hideLabel
                      className="ml-6 mt-1.5"
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section
          id="achiever-mistakes"
          className="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card"
        >
          <div className="flex items-center gap-2">
            <Icon name="notebook" size={18} className="text-brand-strong" />
            <h2 className="font-display text-base font-extrabold text-ink">{t("mistakesTitle")}</h2>
          </div>
          <p className="mt-2 font-display text-xl font-extrabold text-ink">{t("mistakesValue")}</p>
          <p className="mt-1 text-xs leading-5 text-muted">{t("mistakesBody")}</p>
        </section>

        <section
          id="achiever-calendar"
          className="min-w-0 rounded-card border border-border bg-surface-muted/60 p-4"
        >
          <div className="flex items-center gap-2">
            <Icon name="calendar" size={18} className="text-brand-strong" />
            <h2 className="font-display text-base font-extrabold text-ink">{t("calendarTitle")}</h2>
          </div>
          <div className="mt-3" role="group" aria-label={t("calendarTitle")}>
            <div className="grid grid-cols-5 gap-1 text-center" aria-hidden="true">
              {weekdays.map((day) => (
                <span
                  key={day}
                  className="truncate text-[0.62rem] font-bold uppercase tracking-wide text-muted"
                >
                  {day}
                </span>
              ))}
            </div>
            <div className="mt-1 grid grid-cols-5 gap-1">
              {Array.from({ length: 20 }).map((_, index) => {
                const dayNumber = index + 1;
                const isMock = ACHIEVER_CALENDAR_MOCK_DAYS.includes(dayNumber);
                const isStudy = ACHIEVER_CALENDAR_STUDY_DAYS.includes(dayNumber);
                return (
                  <span
                    key={dayNumber}
                    className={cn(
                      "relative grid aspect-square min-w-0 place-items-center rounded-md border text-[0.68rem] font-bold tabular-nums",
                      isMock
                        ? "border-accent-strong/40 bg-accent-soft text-accent-strong"
                        : isStudy
                          ? "border-brand/30 bg-brand-soft text-brand-strong"
                          : "border-border bg-surface text-muted",
                    )}
                  >
                    {dayNumber}
                    {isStudy || isMock ? (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute bottom-1 size-1.5 rounded-full",
                          isMock ? "bg-accent-strong" : "bg-brand",
                        )}
                      />
                    ) : null}
                  </span>
                );
              })}
            </div>
          </div>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[0.68rem] font-semibold text-muted">
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2 rounded-full bg-brand" />
              {t("calendarLegendStudy")}
            </li>
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2 rounded-full bg-accent-strong" />
              {t("calendarLegendMock")}
            </li>
          </ul>
          <p className="mt-2 text-xs leading-5 text-muted">{t("calendarNote")}</p>
          <p className="sr-only">{t("examBody")}</p>
        </section>

        <section
          id="achiever-career"
          className="min-w-0 rounded-card border border-border bg-surface p-4 shadow-card"
        >
          <h2 className="font-display text-base font-extrabold text-ink">{t("careerTitle")}</h2>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {careers.map((career) => (
              <li
                key={career}
                className="rounded-full border border-border bg-canvas px-2.5 py-1 text-xs font-semibold text-ink-soft"
              >
                {career}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[0.68rem] leading-5 text-muted">{t("careerNote")}</p>
        </section>
      </div>

      <PreviewFooter />
    </div>
  );
}
