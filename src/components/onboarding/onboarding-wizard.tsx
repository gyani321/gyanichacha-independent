"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { Button, buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { AuthErrorAlert, DevEnvironmentNotice } from "@/components/auth/auth-ui";
import { useAuth } from "@/components/auth/auth-provider";
import {
  ONBOARDING_CONTENT_LANGUAGES,
  ONBOARDING_INTERFACE_LANGUAGES,
  SENIOR_SECONDARY_STREAMS,
  isStreamRequiredGrade,
} from "@/config/onboarding";
import { BOARD_DEFINITIONS } from "@/config/boards";
import { GRADE_DEFINITIONS } from "@/config/grades";
import type { LanguageCode } from "@/types";
import { getThemeIdForGrade } from "@/themes";
import {
  getGuardianDashboard,
  getMyAccount,
  accountErrorCode,
  type GuardianLearner,
} from "@/services/accounts/account-service";
import {
  completeOnboarding,
  getOnboardingCatalogue,
  getOnboardingState,
  saveOnboardingProgress,
  type AcademicDraft,
  type OnboardingCatalogue,
} from "@/services/accounts/onboarding-service";
import { cn } from "@/lib/utils";
import { adminLandingPath, isStaffRole } from "@/lib/auth/resolve-home";

type WizardStep = 1 | 2;

interface DraftState {
  boardId: string | null;
  grade: number | null;
  streamId: string | null;
  interfaceLanguage: LanguageCode;
  contentLanguages: LanguageCode[];
}

/**
 * Two-step academic onboarding (Phase 5J.5):
 * 1) Board + class (+ stream inline, only when the Firestore catalogue
 *    configures streams for that combination) — no defaults, nothing is
 *    pre-selected; choices come from the trusted catalogue callable.
 * 2) Languages.
 * Completion redirects straight to /dashboard. Preferences live in Profile.
 * Progress still saves server-side at each step (resumable); guardian
 * consent is rechecked by the server on every call.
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
  const [catalogue, setCatalogue] = useState<OnboardingCatalogue | null>(null);
  const [catalogueError, setCatalogueError] = useState(false);
  const [alreadyComplete, setAlreadyComplete] = useState(false);
  const [draft, setDraft] = useState<DraftState>({
    boardId: null,
    grade: null,
    streamId: null,
    interfaceLanguage: (locale === "hi" ? "hi" : "en") as LanguageCode,
    contentLanguages: [(locale === "hi" ? "hi" : "en") as LanguageCode],
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const catalogueEmpty =
    catalogue !== null && catalogue.boards.length === 0 && catalogue.gradeConfigs.length === 0;

  const boardOptions = useMemo(() => {
    if (!catalogue || catalogueEmpty) {
      // Legacy fallback fixtures only (empty catalogue): config lists.
      return BOARD_DEFINITIONS.map((b) => ({
        id: b.id as string,
        label: b.shortName,
      }));
    }
    const ids = new Map<string, string>();
    for (const b of catalogue.boards) {
      ids.set(
        b.id,
        (locale === "hi" ? b.nameHi || b.nameEn : b.nameEn || b.nameHi) ||
          b.shortName ||
          b.code ||
          b.id,
      );
    }
    for (const g of catalogue.gradeConfigs) {
      if (!ids.has(g.boardId)) ids.set(g.boardId, g.boardId);
    }
    return [...ids.entries()].map(([id, label]) => ({ id, label }));
  }, [catalogue, catalogueEmpty, locale]);

  const gradeOptions = useMemo((): number[] => {
    if (!draft.boardId) return [];
    if (!catalogue || catalogueEmpty) return GRADE_DEFINITIONS.map((g) => g.id);
    const grades = catalogue.gradeConfigs
      .filter((g) => g.boardId === draft.boardId)
      .map((g) => g.grade);
    return [...new Set(grades)].sort((a, b) => a - b);
  }, [catalogue, catalogueEmpty, draft.boardId]);

  const streamOptions = useMemo((): { id: string; label: string }[] => {
    if (!draft.boardId || draft.grade === null) return [];
    if (!catalogue || catalogueEmpty) {
      return isStreamRequiredGrade(draft.grade)
        ? SENIOR_SECONDARY_STREAMS.map((s) => ({ id: s, label: s }))
        : [];
    }
    const config = catalogue.gradeConfigs.find(
      (g) => g.boardId === draft.boardId && g.grade === draft.grade,
    );
    if (!config || config.streamIds.length === 0) return [];
    return config.streamIds.map((id) => {
      const stream = catalogue.streams.find((s) => s.id === id || s.code === id);
      const label =
        (locale === "hi" ? stream?.nameHi || stream?.nameEn : stream?.nameEn || stream?.nameHi) ||
        id;
      return { id, label };
    });
  }, [catalogue, catalogueEmpty, draft.boardId, draft.grade, locale]);

  const streamConfigured = streamOptions.length > 0;
  const academicReady =
    draft.boardId !== null &&
    draft.grade !== null &&
    (!streamConfigured || draft.streamId !== null);

  const loadState = useCallback(
    async (targetLearnerId?: string) => {
      setLoading(true);
      setError(null);
      try {
        const [state, cat] = await Promise.all([
          getOnboardingState(targetLearnerId),
          getOnboardingCatalogue().catch(() => null),
        ]);
        if (cat) {
          setCatalogue(cat);
        } else {
          setCatalogueError(true);
        }
        if (state.kind === "guardian" && state.effectiveAccess === false && state.exists) {
          setBlocked(t("consentBlocked"));
          return;
        }
        setBlocked(null);
        const academic = state.academic;
        if (academic) {
          setDraft((current) => ({
            boardId: typeof academic.boardId === "string" ? academic.boardId : current.boardId,
            grade: typeof academic.grade === "number" ? academic.grade : current.grade,
            streamId:
              typeof academic.streamId === "string" ? academic.streamId : current.streamId,
            interfaceLanguage:
              (academic.interfaceLanguage as LanguageCode) || current.interfaceLanguage,
            contentLanguages: (academic.contentLanguages as LanguageCode[])?.length
              ? (academic.contentLanguages as LanguageCode[])
              : current.contentLanguages,
          }));
        }
        if (state.onboardingStatus === "complete") {
          setAlreadyComplete(true);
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

  const draftPayload = useCallback((): AcademicDraft => {
    return {
      learningProgram: "school",
      ...(draft.boardId ? { boardId: draft.boardId } : {}),
      ...(draft.grade !== null ? { grade: draft.grade } : {}),
      streamId: streamConfigured ? draft.streamId : null,
      interfaceLanguage: draft.interfaceLanguage,
      contentLanguages: [...draft.contentLanguages],
      learningPreferences: [],
    };
  }, [draft, streamConfigured]);

  async function goNext() {
    setError(null);
    setBusy(true);
    try {
      await saveOnboardingProgress(1, draftPayload(), learnerId);
      setStep(2);
    } catch (caught) {
      const code = accountErrorCode(caught);
      if (code === "permission-denied") setBlocked(t("consentBlocked"));
      else setError(te("unknown"));
    } finally {
      setBusy(false);
    }
  }

  async function handleComplete() {
    if (!draft.boardId || draft.grade === null) return;
    setError(null);
    setBusy(true);
    try {
      await completeOnboarding(
        {
          learningProgram: "school",
          boardId: draft.boardId,
          grade: draft.grade,
          streamId: streamConfigured ? draft.streamId : null,
          interfaceLanguage: draft.interfaceLanguage,
          contentLanguages: draft.contentLanguages,
          learningPreferences: [],
        },
        learnerId,
      );
      router.replace("/dashboard");
    } catch (caught) {
      const code = accountErrorCode(caught);
      if (code === "permission-denied") setBlocked(t("consentBlocked"));
      else setError(te("unknown"));
    } finally {
      setBusy(false);
    }
  }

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

  if (alreadyComplete) {
    return (
      <div className="space-y-4">
        <p className="text-sm leading-6 text-muted">{t("alreadyCompleted")}</p>
        <Link href="/dashboard" className={buttonStyles({ size: "md" })}>
          {t("openDashboard")}
          <Icon name="arrow-right" size={16} />
        </Link>
      </div>
    );
  }

  const themeName =
    draft.grade !== null ? tt(`${getThemeIdForGrade(draft.grade)}.name`) : null;

  return (
    <div className="space-y-5">
      <DevEnvironmentNotice />
      <AuthErrorAlert message={error} />
      {catalogueError ? (
        <div className="space-y-3">
          <p role="alert" className="text-sm font-semibold text-danger">
            {t("catalogueLoadFailed")}
          </p>
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={() => void loadState(learnerId)}
          >
            {t("retry")}
          </Button>
        </div>
      ) : null}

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
        {[1, 2].map((n) => (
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
          {t("stepOf", { current: step, total: 2 })}
        </span>
      </ol>

      {step === 1 ? (
        <fieldset className="space-y-4">
          <legend className="text-sm font-bold text-ink">{t("boardGradeTitle")}</legend>
          {catalogueEmpty && catalogue !== null ? (
            <p className="text-sm leading-6 text-muted">{t("noCatalogueBoards")}</p>
          ) : null}
          <div>
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-muted">
              {t("board")}
            </p>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("board")}>
              {boardOptions.map((board) => (
                <button
                  key={board.id}
                  type="button"
                  role="radio"
                  aria-checked={draft.boardId === board.id}
                  onClick={() =>
                    setDraft((d) => ({
                      ...d,
                      boardId: board.id,
                      grade: null,
                      streamId: null,
                    }))
                  }
                  className={cn(
                    "min-h-11 rounded-xl border px-3.5 text-sm font-bold transition-colors",
                    draft.boardId === board.id
                      ? "border-brand bg-brand-soft/60 text-ink"
                      : "border-border bg-surface text-ink-soft hover:border-border-strong",
                  )}
                >
                  {board.label}
                </button>
              ))}
            </div>
          </div>
          {draft.boardId ? (
            <div>
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-muted">
                {t("grade")}
              </p>
              {gradeOptions.length === 0 ? (
                <p className="text-sm leading-6 text-muted">{t("noCatalogueGrades")}</p>
              ) : (
                <div className="grid grid-cols-6 gap-2" role="radiogroup" aria-label={t("grade")}>
                  {gradeOptions.map((grade) => (
                    <button
                      key={grade}
                      type="button"
                      role="radio"
                      aria-checked={draft.grade === grade}
                      onClick={() =>
                        setDraft((d) => ({ ...d, grade, streamId: null }))
                      }
                      className={cn(
                        "min-h-11 rounded-xl border text-sm font-extrabold transition-colors",
                        draft.grade === grade
                          ? "border-brand bg-brand text-on-brand"
                          : "border-border bg-surface text-ink-soft hover:border-border-strong",
                      )}
                    >
                      {grade}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : null}
          {streamConfigured ? (
            <div>
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-muted">
                {t("streamTitle")}
              </p>
              <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={t("streamTitle")}>
                {streamOptions.map((stream) => (
                  <button
                    key={stream.id}
                    type="button"
                    role="radio"
                    aria-checked={draft.streamId === stream.id}
                    onClick={() => setDraft((d) => ({ ...d, streamId: stream.id }))}
                    className={cn(
                      "min-h-11 rounded-xl border px-3.5 text-left text-sm font-bold transition-colors",
                      draft.streamId === stream.id
                        ? "border-brand bg-brand text-on-brand"
                        : "border-border bg-surface text-ink-soft hover:border-border-strong",
                    )}
                  >
                    {stream.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {themeName ? (
            <p className="text-xs leading-5 text-muted">
              {t("themeForGrade")}: <strong className="text-ink">{themeName}</strong>
            </p>
          ) : null}
        </fieldset>
      ) : null}

      {step === 2 ? (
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

      <div className="flex items-center justify-between gap-3">
        <Button
          type="button"
          variant="ghost"
          size="md"
          disabled={step === 1 || busy}
          onClick={() => setStep(1)}
        >
          <Icon name="arrow-left" size={16} />
          {t("back")}
        </Button>
        {step === 1 ? (
          <Button
            type="button"
            size="md"
            disabled={busy || !academicReady}
            onClick={() => void goNext()}
          >
            {busy ? t("saving") : t("next")}
            <Icon name="arrow-right" size={16} />
          </Button>
        ) : (
          <Button
            type="button"
            size="md"
            disabled={busy || draft.contentLanguages.length === 0 || !academicReady}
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
