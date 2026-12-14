"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { Button, buttonStyles } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icons";
import { AuthErrorAlert, AuthSuccessAlert, DevEnvironmentNotice } from "@/components/auth/auth-ui";
import { useAuth } from "@/components/auth/auth-provider";
import {
  isCurriculumContentAvailable,
  LEARNING_PREFERENCE_IDS,
  ONBOARDING_CONTENT_LANGUAGES,
  ONBOARDING_INTERFACE_LANGUAGES,
  SENIOR_SECONDARY_STREAMS,
  isStreamRequiredGrade,
  type LearningPreferenceId,
} from "@/config/onboarding";
import { BOARD_DEFINITIONS } from "@/config/boards";
import { GRADE_DEFINITIONS } from "@/config/grades";
import type { BoardId, Grade, LanguageCode } from "@/types";
import { getThemeIdForGrade } from "@/themes";
import {
  getGuardianDashboard,
  getMyAccount,
  accountErrorCode,
  type GuardianLearner,
} from "@/services/accounts/account-service";
import {
  completeOnboarding,
  getOnboardingState,
  saveOnboardingProgress,
  type AcademicDraft,
  type AcademicProfile,
} from "@/services/accounts/onboarding-service";
import { cn } from "@/lib/utils";
import { adminLandingPath, isStaffRole } from "@/lib/auth/resolve-home";

type WizardStep = 1 | 2 | 3 | 4 | 5;

interface DraftState {
  boardId: BoardId;
  grade: Grade;
  streamId: string | null;
  interfaceLanguage: LanguageCode;
  contentLanguages: LanguageCode[];
  learningPreferences: LearningPreferenceId[];
}

const DEFAULT_DRAFT: DraftState = {
  boardId: "cbse",
  grade: 6,
  streamId: null,
  interfaceLanguage: "en",
  contentLanguages: ["en"],
  learningPreferences: [],
};

/**
 * Multi-step academic onboarding (Phase 4B.4). Progress is saved to the
 * server at each step (resumable). Authorization — including guardian
 * consent — is rechecked by the callables on every save/complete; this UI
 * only mirrors the resulting states.
 */
export function OnboardingWizard() {
  const t = useTranslations("auth.onboarding");
  const te = useTranslations("auth.errors");
  const tt = useTranslations("themes");
  const locale = useLocale();
  const router = useRouter();
  const { status, user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [blocked, setBlocked] = useState<string | null>(null);
  const [staffRole, setStaffRole] = useState<string | null>(null);
  const [learners, setLearners] = useState<readonly GuardianLearner[] | null>(null);
  const [learnerId, setLearnerId] = useState<string | undefined>(undefined);
  const [step, setStep] = useState<WizardStep>(1);
  const [draft, setDraft] = useState<DraftState>(DEFAULT_DRAFT);
  const [completed, setCompleted] = useState<AcademicProfile | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const streamStepVisible = isStreamRequiredGrade(draft.grade);

  const loadState = useCallback(
    async (targetLearnerId?: string) => {
      setLoading(true);
      setError(null);
      try {
        const state = await getOnboardingState(targetLearnerId);
        if (state.kind === "guardian" && state.effectiveAccess === false && state.exists) {
          setBlocked(t("consentBlocked"));
          setLearners((current) => current);
          return;
        }
        setBlocked(null);
        const academic = state.academic;
        if (academic) {
          setDraft((current) => ({
            boardId: (academic.boardId as BoardId) || current.boardId,
            grade: ((academic.grade as Grade) || current.grade) as Grade,
            streamId: (academic.streamId as string | null) ?? null,
            interfaceLanguage:
              (academic.interfaceLanguage as LanguageCode) || current.interfaceLanguage,
            contentLanguages: (academic.contentLanguages as LanguageCode[])?.length
              ? (academic.contentLanguages as LanguageCode[])
              : current.contentLanguages,
            learningPreferences:
              (academic.learningPreferences as LearningPreferenceId[]) ??
              current.learningPreferences,
          }));
        }
        if (state.onboardingStatus === "complete" && academic) {
          setCompleted({
            learningProgram: "school",
            boardId: academic.boardId as string,
            grade: academic.grade as number,
            streamId: (academic.streamId as string | null) ?? null,
            interfaceLanguage: academic.interfaceLanguage as string,
            contentLanguages: (academic.contentLanguages as string[]) ?? [],
            learningPreferences: (academic.learningPreferences as string[]) ?? [],
          });
        }
      } catch (caught) {
        const code = accountErrorCode(caught);
        if (code === "permission-denied") {
          setBlocked(t("consentBlocked"));
        } else if (code === "failed-precondition") {
          setBlocked(t("provisioningRequired"));
        } else {
          setError(te("unknown"));
        }
      } finally {
        setLoading(false);
      }
    },
    [t, te],
  );

  // Boot: resolve target (own profile or guardian learner list), then state.
  useEffect(() => {
    if (status === "unauthenticated" || status === "error") {
      router.replace("/login");
      return;
    }
    if (status !== "authenticated" && status !== "verification-required") {
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const account = await getMyAccount();
        if (cancelled) return;
        if (account.provisioned && isStaffRole(account.role)) {
          // Staff accounts never enter learner onboarding (F-10).
          setStaffRole(account.role);
          setBlocked(t("staffBlocked"));
          setLoading(false);
          return;
        }
        if (account.provisioned && account.role === "parent") {
          const dashboard = await getGuardianDashboard();
          if (cancelled) return;
          setLearners(dashboard.learners);
          const first = dashboard.learners[0];
          if (first) {
            setLearnerId(first.learnerId);
            void loadState(first.learnerId);
            return;
          }
          setLoading(false);
          return;
        }
        void loadState(undefined);
      } catch {
        if (!cancelled) {
          void loadState(undefined);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [status, router, loadState, t]);

  const draftPayload = useCallback(
    (overrides: Partial<DraftState> = {}): AcademicDraft => {
      const merged = { ...draft, ...overrides };
      return {
        learningProgram: "school",
        boardId: merged.boardId,
        grade: merged.grade,
        streamId: isStreamRequiredGrade(merged.grade) ? merged.streamId : null,
        interfaceLanguage: merged.interfaceLanguage,
        contentLanguages: [...merged.contentLanguages],
        learningPreferences: [...merged.learningPreferences],
      };
    },
    [draft],
  );

  async function goNext() {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await saveOnboardingProgress(step, draftPayload(), learnerId);
      setStep((current) => Math.min(5, current + 1) as WizardStep);
    } catch (caught) {
      const code = accountErrorCode(caught);
      if (code === "permission-denied") setBlocked(t("consentBlocked"));
      else setError(te("unknown"));
    } finally {
      setBusy(false);
    }
  }

  async function handleComplete() {
    setError(null);
    setBusy(true);
    try {
      const result = await completeOnboarding(
        {
          learningProgram: "school",
          boardId: draft.boardId,
          grade: draft.grade,
          streamId: isStreamRequiredGrade(draft.grade) ? draft.streamId : null,
          interfaceLanguage: draft.interfaceLanguage,
          contentLanguages: draft.contentLanguages,
          learningPreferences: draft.learningPreferences,
        },
        learnerId,
      );
      setCompleted(result.academic);
      setNotice(result.alreadyCompleted ? t("alreadyCompleted") : t("completed"));
    } catch (caught) {
      const code = accountErrorCode(caught);
      if (code === "permission-denied") setBlocked(t("consentBlocked"));
      else setError(te("invalid-consent-transition"));
    } finally {
      setBusy(false);
    }
  }

  const themeId = useMemo(() => getThemeIdForGrade(draft.grade), [draft.grade]);
  const contentAvailable = isCurriculumContentAvailable(draft.boardId, draft.grade);

  if (status === "initializing" || loading) {
    return (
      <div aria-busy="true" role="status" className="space-y-3">
        <p className="text-sm font-semibold text-muted">{t("loading")}</p>
        <div className="h-40 animate-pulse rounded-2xl bg-surface-muted" />
      </div>
    );
  }

  if (status === "verification-required") {
    return (
      <div className="space-y-4">
        <p className="rounded-xl border border-warning/30 bg-warning-soft/70 px-4 py-3 text-sm font-semibold text-warning">
          {t("verifyFirst")}
        </p>
        <Link href="/verify-email" className={buttonStyles({ size: "md" })}>
          {t("verifyCta")}
        </Link>
      </div>
    );
  }

  if (blocked) {
    return (
      <div className="space-y-4">
        <p
          role="alert"
          className="rounded-xl border border-warning/30 bg-warning-soft/70 px-4 py-3 text-sm font-semibold text-warning"
        >
          {blocked}
        </p>
        <div className="flex flex-wrap gap-2">
          {staffRole ? (
            <Link href={adminLandingPath(staffRole)} className={buttonStyles({ size: "md" })}>
              {t("openAdmin")}
            </Link>
          ) : (
            <Link href="/parent" className={buttonStyles({ variant: "secondary", size: "md" })}>
              {t("openParent")}
            </Link>
          )}
          <Link href="/account" className={buttonStyles({ variant: "ghost", size: "md" })}>
            {t("backToAccount")}
          </Link>
        </div>
      </div>
    );
  }

  if (learners !== null && learners.length === 0) {
    return (
      <div className="space-y-4">
        <p className="text-sm leading-6 text-muted">{t("noLearners")}</p>
        <Link href="/parent" className={buttonStyles({ size: "md" })}>
          {t("openParent")}
        </Link>
      </div>
    );
  }

  if (completed) {
    const completedTheme = getThemeIdForGrade(completed.grade);
    return (
      <div className="space-y-5">
        <AuthSuccessAlert message={notice ?? t("completed")} />
        <dl className="divide-y divide-border rounded-2xl border border-border bg-surface">
          {[
            [t("summaryBoard"), completed.boardId.toUpperCase()],
            [t("summaryGrade"), `${completed.grade}`],
            [t("summaryStream"), completed.streamId ?? t("notApplicable")],
            [t("summaryInterface"), completed.interfaceLanguage],
            [t("summaryContent"), completed.contentLanguages.join(", ")],
          ].map(([label, value]) => (
            <div key={label} className="flex items-center justify-between gap-4 px-4 py-3">
              <dt className="text-xs font-bold uppercase tracking-wide text-muted">{label}</dt>
              <dd className="text-sm font-semibold capitalize text-ink">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="rounded-2xl border border-border bg-brand-soft/50 px-4 py-4">
          <h2 className="font-display text-base font-extrabold text-ink">{t("themeTitle")}</h2>
          <p className="mt-1 text-sm leading-6 text-muted">{tt(`${completedTheme}.name`)}</p>
          <Link
            href={`/preview/class/${completed.grade}`}
            className={cn(buttonStyles({ variant: "secondary", size: "md" }), "mt-3")}
          >
            {t("viewThemePreview")}
            <Icon name="arrow-right" size={16} />
          </Link>
        </div>
        <p className="text-xs leading-5 text-muted">
          {locale === "hi" ? t("dashboardLater") : t("dashboardLater")}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <DevEnvironmentNotice />
      <AuthErrorAlert message={error} />

      {learners && learners.length > 0 ? (
        <fieldset>
          <legend className="text-sm font-bold text-ink">{t("selectLearner")}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {learners.map((learner) => (
              <button
                key={learner.learnerId}
                type="button"
                aria-pressed={learnerId === learner.learnerId}
                disabled={!learner.effectiveAccess}
                aria-disabled={!learner.effectiveAccess || undefined}
                onClick={() => {
                  setLearnerId(learner.learnerId);
                  void loadState(learner.learnerId);
                }}
                className={cn(
                  buttonStyles({
                    variant: learnerId === learner.learnerId ? "soft" : "secondary",
                    size: "sm",
                  }),
                  !learner.effectiveAccess && "opacity-50",
                )}
              >
                {learner.displayName ?? learner.learnerId}
                {!learner.effectiveAccess ? ` (${t("consentPendingLabel")})` : ""}
              </button>
            ))}
          </div>
        </fieldset>
      ) : null}

      <ol className="flex items-center gap-1.5" aria-label={t("progressLabel")}>
        {[1, 2, 3, 4, 5].map((n) => (
          <li
            key={n}
            aria-current={step === n ? "step" : undefined}
            className={cn(
              "grid size-8 place-items-center rounded-full text-xs font-extrabold",
              n < step
                ? "bg-success text-white"
                : n === step
                  ? "bg-brand text-on-brand"
                  : "bg-surface-muted text-muted",
            )}
          >
            {n < step ? <Icon name="check" size={14} /> : n}
          </li>
        ))}
        <span className="ml-2 text-xs font-bold text-muted">
          {t("stepOf", { current: step, total: 5 })}
        </span>
      </ol>

      {step === 1 ? (
        <fieldset className="space-y-3">
          <legend className="text-sm font-bold text-ink">{t("pathwayTitle")}</legend>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-brand bg-brand-soft/60 p-3.5">
            <input
              type="radio"
              name="program"
              defaultChecked
              className="mt-1 size-4 accent-brand"
            />
            <span>
              <span className="text-sm font-bold text-ink">{t("programSchool")}</span>
              <span className="mt-0.5 block text-xs leading-5 text-muted">
                {t("programSchoolBody")}
              </span>
            </span>
          </label>
          {[t("programJee"), t("programNeet"), t("programFoundation"), t("programDropper")].map(
            (label) => (
              <div
                key={label}
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-muted/60 p-3.5 opacity-70"
              >
                <span className="text-sm font-semibold text-muted">{label}</span>
                <Badge variant="neutral">{t("comingSoon")}</Badge>
              </div>
            ),
          )}
        </fieldset>
      ) : null}

      {step === 2 ? (
        <fieldset className="space-y-4">
          <legend className="text-sm font-bold text-ink">{t("boardGradeTitle")}</legend>
          <div>
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-muted">
              {t("board")}
            </p>
            <div className="flex flex-wrap gap-2">
              {BOARD_DEFINITIONS.map((board) => (
                <button
                  key={board.id}
                  type="button"
                  aria-pressed={draft.boardId === board.id}
                  onClick={() => setDraft((d) => ({ ...d, boardId: board.id }))}
                  className={buttonStyles({
                    variant: draft.boardId === board.id ? "soft" : "secondary",
                    size: "sm",
                  })}
                >
                  {board.shortName}
                  {board.isMvp ? "" : ` · ${t("plannedBoard")}`}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-muted">
              {t("grade")}
            </p>
            <div className="grid grid-cols-6 gap-2" role="radiogroup" aria-label={t("grade")}>
              {GRADE_DEFINITIONS.map((grade) => (
                <button
                  key={grade.id}
                  type="button"
                  role="radio"
                  aria-checked={draft.grade === grade.id}
                  onClick={() =>
                    setDraft((d) => ({
                      ...d,
                      grade: grade.id,
                      streamId: isStreamRequiredGrade(grade.id) ? d.streamId : null,
                    }))
                  }
                  className={cn(
                    "min-h-11 rounded-xl border text-sm font-extrabold transition-colors",
                    draft.grade === grade.id
                      ? "border-brand bg-brand text-on-brand"
                      : "border-border bg-surface text-ink-soft hover:border-border-strong",
                  )}
                >
                  {grade.id}
                </button>
              ))}
            </div>
          </div>
          <p className="text-xs leading-5 text-muted">
            {contentAvailable ? t("contentAvailable") : t("contentLater")}
          </p>
        </fieldset>
      ) : null}

      {step === 3 ? (
        <fieldset className="space-y-3">
          <legend className="text-sm font-bold text-ink">{t("streamTitle")}</legend>
          {streamStepVisible ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {SENIOR_SECONDARY_STREAMS.map((stream) => (
                <button
                  key={stream}
                  type="button"
                  aria-pressed={draft.streamId === stream}
                  onClick={() => setDraft((d) => ({ ...d, streamId: stream }))}
                  className={buttonStyles({
                    variant: draft.streamId === stream ? "soft" : "secondary",
                    size: "md",
                    className: "justify-start capitalize",
                  })}
                >
                  {t(`stream_${stream}` as never)}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-sm leading-6 text-muted">{t("streamNotApplicable")}</p>
          )}
        </fieldset>
      ) : null}

      {step === 4 ? (
        <fieldset className="space-y-4">
          <legend className="text-sm font-bold text-ink">{t("languageTitle")}</legend>
          <div>
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-muted">
              {t("interfaceLanguage")}
            </p>
            <div className="flex gap-2">
              {ONBOARDING_INTERFACE_LANGUAGES.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  aria-pressed={draft.interfaceLanguage === lang}
                  onClick={() => setDraft((d) => ({ ...d, interfaceLanguage: lang }))}
                  className={buttonStyles({
                    variant: draft.interfaceLanguage === lang ? "soft" : "secondary",
                    size: "md",
                  })}
                >
                  {lang === "en" ? "English" : "हिन्दी"}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-muted">
              {t("contentLanguages")}
            </p>
            <div className="flex flex-wrap gap-2">
              {ONBOARDING_CONTENT_LANGUAGES.map((lang) => {
                const checked = draft.contentLanguages.includes(lang);
                return (
                  <label
                    key={lang}
                    className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface px-3.5 text-sm font-semibold text-ink-soft"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setDraft((d) => ({
                          ...d,
                          contentLanguages: checked
                            ? d.contentLanguages.filter((l) => l !== lang)
                            : [...d.contentLanguages, lang],
                        }))
                      }
                      className="size-4 accent-brand"
                    />
                    {lang === "en" ? "English" : "हिन्दी"}
                  </label>
                );
              })}
            </div>
            {draft.contentLanguages.length === 0 ? (
              <p role="alert" className="mt-1 text-xs font-semibold text-danger">
                {t("contentLanguageRequired")}
              </p>
            ) : null}
          </div>
        </fieldset>
      ) : null}

      {step === 5 ? (
        <div className="space-y-4">
          <fieldset>
            <legend className="text-sm font-bold text-ink">{t("preferencesTitle")}</legend>
            <p className="mt-1 text-xs leading-5 text-muted">{t("preferencesHint")}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {LEARNING_PREFERENCE_IDS.map((pref) => {
                const checked = draft.learningPreferences.includes(pref);
                return (
                  <label
                    key={pref}
                    className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface px-3.5 text-sm font-semibold text-ink-soft"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setDraft((d) => ({
                          ...d,
                          learningPreferences: checked
                            ? d.learningPreferences.filter((p) => p !== pref)
                            : [...d.learningPreferences, pref],
                        }))
                      }
                      className="size-4 accent-brand"
                    />
                    {t(`pref_${pref}` as never)}
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="rounded-2xl border border-border bg-canvas px-4 py-4">
            <h2 className="font-display text-base font-extrabold text-ink">{t("reviewTitle")}</h2>
            <dl className="mt-2 space-y-1.5 text-sm text-muted">
              <div className="flex justify-between gap-3">
                <dt>{t("board")}</dt>
                <dd className="font-semibold text-ink">{draft.boardId.toUpperCase()}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>{t("grade")}</dt>
                <dd className="font-semibold text-ink">{draft.grade}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>{t("streamTitle")}</dt>
                <dd className="font-semibold capitalize text-ink">
                  {streamStepVisible ? (draft.streamId ?? t("notSelected")) : t("notApplicable")}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>{t("interfaceLanguage")}</dt>
                <dd className="font-semibold text-ink">{draft.interfaceLanguage}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>{t("contentLanguages")}</dt>
                <dd className="font-semibold text-ink">{draft.contentLanguages.join(", ")}</dd>
              </div>
            </dl>
            <p className="mt-3 flex items-start gap-2 text-xs leading-5 text-muted">
              <Icon name="sparkles" size={15} className="mt-0.5 shrink-0 text-brand-strong" />
              <span>
                {t("themeForGrade")}: <strong className="text-ink">{tt(`${themeId}.name`)}</strong>
                {contentAvailable ? ` · ${t("contentAvailable")}` : ` · ${t("contentLater")}`}
              </span>
            </p>
          </div>
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-3">
        <Button
          type="button"
          variant="ghost"
          size="md"
          disabled={step === 1 || busy}
          onClick={() => setStep((current) => Math.max(1, current - 1) as WizardStep)}
        >
          <Icon name="arrow-left" size={16} />
          {t("back")}
        </Button>
        {step < 5 ? (
          <Button
            type="button"
            size="md"
            disabled={busy || draft.contentLanguages.length === 0}
            onClick={() => void goNext()}
          >
            {busy ? t("saving") : t("next")}
            <Icon name="arrow-right" size={16} />
          </Button>
        ) : (
          <Button
            type="button"
            size="md"
            disabled={
              busy || draft.contentLanguages.length === 0 || (streamStepVisible && !draft.streamId)
            }
            onClick={() => void handleComplete()}
          >
            {busy ? t("saving") : t("complete")}
          </Button>
        )}
      </div>
      <p className="text-xs leading-5 text-muted">{t("resumableHint")}</p>
      {user ? <span className="sr-only">{user.email}</span> : null}
    </div>
  );
}
