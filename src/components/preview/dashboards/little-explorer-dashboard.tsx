import { useTranslations } from "next-intl";
import type { Grade } from "@/types";
import { LITTLE_EXPLORER_SUBJECTS, LITTLE_STARS, LITTLE_WEEK } from "@/data/preview/dashboard-data";
import { Mascot } from "@/components/brand/mascot";
import { Icon } from "@/components/ui/icons";
import { PreviewFooter } from "../preview-footer";
import { PreviewNav, type PreviewNavItem } from "../preview-nav";
import { PreviewProfile } from "../preview-profile";
import { SubjectScene } from "../subject-scene";
import { SubjectSupportBadge } from "../subject-support-badge";

/**
 * Little Explorers (Classes 1–3): picture-first, roomy and playful.
 * Large illustrated subject cards, visual star rewards instead of numeric
 * statistics, and no ranking or leaderboard anywhere in this theme.
 */
export function LittleExplorerDashboard({ grade }: { grade: Grade }) {
  const t = useTranslations("preview.dashboards.little");
  const tn = useTranslations("preview.nav");
  const tp = useTranslations("preview.panels");
  const td = useTranslations("preview.demo");
  const tc = useTranslations("common");
  const ts = useTranslations("subjects");
  const days = useTranslations("preview").raw("days") as string[];

  const navItems: PreviewNavItem[] = [
    { id: "little-learn", label: tn("overview"), icon: "star" },
    { id: "little-subjects", label: tn("subjects"), icon: "book" },
    { id: "little-week", label: tn("week"), icon: "chart" },
    { id: "little-activities", label: tn("activities"), icon: "sparkles" },
  ];

  const activities = t.raw("activities") as string[];

  const activityMeta = [
    { state: t("activityDone"), time: t("activityYesterday") },
    { state: t("activityDone"), time: t("activityToday") },
    { state: null, time: t("activityToday") },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <PreviewNav
        variant="top"
        navLabel={tc("mainNav")}
        items={navItems}
        profile={<PreviewProfile grade={grade} />}
        notifications={td("notifications")}
        notificationBody={td("notificationBody")}
        demoNote={td("note")}
      />

      <section
        id="little-learn"
        className="relative mt-5 overflow-hidden rounded-[2rem] border border-border bg-surface p-5 shadow-card sm:p-7"
      >
        <svg
          viewBox="0 0 320 180"
          className="pointer-events-none absolute -right-8 -top-8 h-44 w-72 opacity-70 sm:h-52 sm:w-80"
          aria-hidden="true"
          focusable="false"
        >
          <circle cx="262" cy="38" r="20" fill="#FFB340" />
          <path
            d="M150 150c0-52 42-94 94-94 8 0 16 1 22 3"
            fill="none"
            stroke="#F2785C"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <path
            d="M172 150c0-40 32-72 72-72 6 0 12 1 17 2"
            fill="none"
            stroke="#FFB340"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <path
            d="M194 150c0-28 22-50 50-50 5 0 9 1 13 2"
            fill="none"
            stroke="#3F9D7B"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <ellipse cx="196" cy="132" rx="22" ry="9" fill="#FFFFFF" opacity="0.9" />
          <ellipse cx="214" cy="124" rx="16" ry="8" fill="#FFFFFF" opacity="0.9" />
        </svg>
        <div className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 sm:gap-5">
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              {t("welcomeTitle")}
            </h1>
            <p className="mt-2 max-w-md text-sm leading-7 text-muted sm:text-base">
              {t("welcomeBody")}
            </p>
            <button
              type="button"
              aria-disabled="true"
              className="mt-5 inline-flex min-h-14 items-center gap-2 rounded-2xl bg-brand px-6 text-base font-bold text-on-brand"
            >
              <Icon name="star" size={20} />
              {t("startLesson")}
            </button>
            <p className="mt-2 text-[0.68rem] font-semibold uppercase tracking-wide text-muted">
              {tc("previewNotice")}
            </p>
          </div>
          <div className="w-28 shrink-0 min-[430px]:w-36 sm:w-44">
            <Mascot
              expression="encouraging"
              decorative={false}
              alt={t("mascotAlt")}
              className="animate-float motion-reduce:animate-none"
            />
          </div>
        </div>
      </section>

      <section aria-labelledby="little-subjects-title" className="mt-6">
        <h2
          id="little-subjects-title"
          className="font-display text-lg font-extrabold tracking-tight text-ink"
        >
          {t("subjectsTitle")}
        </h2>
        <p className="mt-1 max-w-xl text-xs leading-5 text-muted">{td("subjectsNote")}</p>
        <ul className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {LITTLE_EXPLORER_SUBJECTS.map((subject) => {
            const filledStars = Math.max(0, Math.min(5, Math.round(subject.progress / 20)));
            return (
              <li key={subject.id} className="min-w-0">
                <article className="flex h-full flex-col items-center rounded-[1.5rem] border border-border bg-surface p-3 text-center shadow-card sm:p-4">
                  <SubjectScene subjectId={subject.id} />
                  <h3 className="mt-3 font-display text-base font-bold text-ink sm:text-lg">
                    {ts(subject.nameKey)}
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-muted">
                    {tp("lessons", { count: subject.lessons })}
                  </p>
                  <span className="mt-2 flex gap-1" aria-hidden="true">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <span
                        key={index}
                        className={
                          index < filledStars ? "text-accent-strong" : "text-border-strong"
                        }
                      >
                        <Icon name="star" size={16} />
                      </span>
                    ))}
                  </span>
                  <p className="sr-only">
                    {tp("progress")}: {subject.progress}%
                  </p>
                  <SubjectSupportBadge grade={grade} subject={subject.nameKey} className="mt-2.5" />
                </article>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <section
          id="little-week"
          className="min-w-0 rounded-card border border-border bg-surface p-5 shadow-card"
        >
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent-strong">
              <Icon name="star" size={22} />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-extrabold text-ink">{t("starsTitle")}</h2>
              <p className="text-xs font-semibold text-accent-strong">{t("starsValue")}</p>
            </div>
          </div>
          <ul className="mt-4 flex flex-wrap gap-1.5" aria-label={t("starsTitle")}>
            {Array.from({ length: LITTLE_STARS.total }).map((_, index) => (
              <li
                key={index}
                aria-hidden="true"
                className={
                  index < LITTLE_STARS.earned
                    ? "grid size-9 place-items-center rounded-full bg-accent text-on-accent sm:size-10"
                    : "grid size-9 place-items-center rounded-full border border-border bg-surface-muted text-muted sm:size-10"
                }
              >
                <Icon name="star" size={17} />
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm leading-6 text-muted">{t("starsBody")}</p>

          <div className="mt-4 rounded-2xl border border-border bg-canvas p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-muted">
              {t("progressTitle")}
            </p>
            <ul className="mt-3 flex gap-2" aria-label={t("progressBody")}>
              {LITTLE_WEEK.map((minutes, index) => {
                const done = minutes >= 12;
                const day = days[index] ?? String(index + 1);
                return (
                  <li key={day} className="min-w-0 flex-1 text-center">
                    <span
                      aria-hidden="true"
                      className={
                        done
                          ? "mx-auto grid size-10 place-items-center rounded-full bg-success text-white sm:size-11"
                          : "mx-auto grid size-10 place-items-center rounded-full border border-border bg-surface text-muted sm:size-11"
                      }
                    >
                      <Icon name={done ? "check" : "star"} size={18} />
                    </span>
                    <span className="mt-1 block truncate text-[0.68rem] font-bold text-ink-soft">
                      {day}
                    </span>
                    <span className="sr-only">
                      {day}: {done ? t("activityDone") : tc("minutes", { count: minutes })}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-center text-xs font-semibold text-muted">{t("progressBody")}</p>
          </div>
        </section>

        <section
          id="little-activities"
          className="min-w-0 rounded-card border border-border bg-surface p-5 shadow-card"
        >
          <h2 className="font-display text-lg font-extrabold text-ink">{t("activitiesTitle")}</h2>
          <ol className="mt-3 space-y-2.5">
            {activities.map((activity, index) => (
              <li
                key={activity}
                className="flex items-center gap-3 rounded-2xl border border-border bg-canvas p-3"
              >
                <span
                  className={
                    index < 2
                      ? "grid size-10 shrink-0 place-items-center rounded-full bg-success text-white"
                      : "grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand-strong"
                  }
                >
                  <Icon name={index < 2 ? "check" : "sparkles"} size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-ink">{activity}</p>
                  <p className="text-xs text-muted">{activityMeta[index]?.time}</p>
                </div>
                <span className="shrink-0 text-[0.68rem] font-bold text-brand-strong">
                  {activityMeta[index]?.state ?? t("activityToday")}
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-4 flex items-start gap-2 rounded-xl bg-brand-soft/60 p-3 text-xs leading-5 text-brand-strong">
            <Icon name="lock" size={15} className="mt-0.5 shrink-0" />
            {t("privateNote")}
          </p>
        </section>
      </div>

      <PreviewFooter />
    </div>
  );
}
