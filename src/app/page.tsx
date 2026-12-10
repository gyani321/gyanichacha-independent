import { LearningStages } from "@/components/shared/learning-stages";
import { Badge } from "@/components/ui/badge";
import {
  APP_DESCRIPTION,
  APP_NAME,
  APP_PHASE,
  APP_TAGLINE,
  getBoardDefinition,
  getLanguageDefinition,
  MVP_SCOPE,
} from "@/config";
import { formatGradeRange } from "@/lib/utils";

export default function HomePage() {
  const mvpBoard = getBoardDefinition(MVP_SCOPE.boardId);
  const mvpLanguages = MVP_SCOPE.interfaceLanguages
    .map((code) => getLanguageDefinition(code).name)
    .join(", ");
  const mvpSubjects = MVP_SCOPE.subjects.map((subject) => subject.name).join(" & ");

  const scopeFacts = [
    { label: "Initial board", value: mvpBoard.shortName },
    { label: "Initial classes", value: formatGradeRange(MVP_SCOPE.grades) },
    { label: "Subjects", value: mvpSubjects },
    { label: "Languages", value: mvpLanguages },
  ];

  return (
    <>
      <section className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(79,70,229,0.14),transparent_55%),radial-gradient(circle_at_bottom_right,rgba(245,158,11,0.12),transparent_50%)]"
        />
        <div className="relative mx-auto max-w-6xl px-6 py-20 sm:py-28">
          <div className="max-w-3xl">
            <Badge variant="brand">{APP_PHASE}</Badge>
            <h1 className="mt-6 text-5xl font-black tracking-tight text-ink sm:text-7xl">
              {APP_NAME}
            </h1>
            <p className="mt-4 text-2xl font-semibold text-brand sm:text-3xl">{APP_TAGLINE}</p>
            <p className="mt-6 max-w-2xl text-base leading-7 text-muted sm:text-lg">
              {APP_DESCRIPTION}
            </p>
            <p className="mt-8 max-w-2xl rounded-xl border border-border bg-surface/80 p-4 text-sm leading-6 text-muted">
              This is a temporary development landing page. Learning content, accounts, dashboards
              and assessments will be built phase by phase. Nothing on this page represents a live
              student service.
            </p>
          </div>

          <dl className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {scopeFacts.map((fact) => (
              <div
                key={fact.label}
                className="rounded-2xl border border-border bg-surface p-5 shadow-sm"
              >
                <dt className="text-xs font-semibold uppercase tracking-widest text-muted">
                  {fact.label}
                </dt>
                <dd className="mt-2 text-lg font-bold text-ink">{fact.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="border-y border-border bg-surface/60">
        <div className="mx-auto max-w-6xl px-6 py-16 sm:py-20">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              Four interfaces. One learning platform.
            </h2>
            <p className="mt-3 text-base leading-7 text-muted">
              The experience adapts to the learner&apos;s class while shared business logic stays
              centralized. Theme names are architectural placeholders; final visual design belongs
              to the branding phase.
            </p>
          </div>
          <div className="mt-8">
            <LearningStages />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-16 sm:py-20">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 sm:p-8">
          <h2 className="text-xl font-bold text-amber-900">Foundation status</h2>
          <div className="mt-4 grid gap-6 text-sm leading-6 text-amber-900 sm:grid-cols-2">
            <div>
              <p className="font-semibold">Implemented in this phase</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>Next.js App Router shell with strict TypeScript and Tailwind CSS.</li>
                <li>Typed configuration for grades, boards, languages and MVP scope.</li>
                <li>Tested grade-to-theme mapping for all four age bands.</li>
                <li>Project documentation, environment template and Git isolation.</li>
              </ul>
            </div>
            <div>
              <p className="font-semibold">Not implemented yet</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>Firebase, authentication and parental consent.</li>
                <li>Curriculum content, assessments and progress tracking.</li>
                <li>XP, GyaniCoins, badges and leaderboards.</li>
                <li>Premium subscriptions, payments and the AI tutor.</li>
              </ul>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
