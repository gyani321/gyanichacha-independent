"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { Button, buttonStyles } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icons";
import { AuthErrorAlert, AuthSuccessAlert, DevEnvironmentNotice } from "@/components/auth/auth-ui";
import { useAuth } from "@/components/auth/auth-provider";
import { BOARD_DEFINITIONS } from "@/config/boards";
import { GRADE_DEFINITIONS } from "@/config/grades";
import {
  LEARNING_PREFERENCE_IDS,
  ONBOARDING_CONTENT_LANGUAGES,
  ONBOARDING_INTERFACE_LANGUAGES,
  SENIOR_SECONDARY_STREAMS,
  isStreamRequiredGrade,
  type LearningPreferenceId,
} from "@/config/onboarding";
import type { BoardId, Grade, LanguageCode } from "@/types";
import { getThemeIdForGrade } from "@/themes";
import {
  getGuardianDashboard,
  accountErrorCode,
  type GuardianLearner,
} from "@/services/accounts/account-service";
import {
  getOnboardingCatalogue,
  getOnboardingState,
  updateAcademicPreferences,
  type AcademicProfile,
  type OnboardingCatalogue,
} from "@/services/accounts/onboarding-service";
import { cn } from "@/lib/utils";
import { adminLandingPath, isStaffRole } from "@/lib/auth/resolve-home";

interface FormState {
  // Phase 5J.5: catalogue board ids are strings (Firestore-derived), no
  // longer limited to the static config union.
  boardId: string;
  grade: Grade;
  streamId: string | null;
  interfaceLanguage: LanguageCode;
  contentLanguages: LanguageCode[];
  learningPreferences: LearningPreferenceId[];
}

/**
 * Academic preference settings (Phase 4B.5). Saves go through the
 * `updateAcademicPreferences` callable (server rechecks authorization and
 * consent); major academic changes (board/grade/stream) require an
 * explicit confirmation step. Roles/consent/XP are never editable here.
 */
export function ProfileSettings() {
  const t = useTranslations("auth.profile");
  const te = useTranslations("auth.errors");
  const tt = useTranslations("themes");
  const tOnb = useTranslations("auth.onboarding");
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { status } = useAuth();
  const learnerIdParam = searchParams.get("learnerId");
  const learnerId = learnerIdParam?.trim() ? learnerIdParam : undefined;

  const [loading, setLoading] = useState(true);
  const [blocked, setBlocked] = useState<string | null>(null);
  const [staffRole, setStaffRole] = useState<string | null>(null);
  const [learners, setLearners] = useState<readonly GuardianLearner[] | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [saved, setSaved] = useState<AcademicProfile | null>(null);
  const [catalogue, setCatalogue] = useState<OnboardingCatalogue | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(
    async (targetLearnerId?: string) => {
      setLoading(true);
      setError(null);
      try {
        const [state, cat] = await Promise.all([
          getOnboardingState(targetLearnerId),
          // Phase 5J.5: options derive from the Firestore catalogue when
          // available; failure falls back to config lists below.
          getOnboardingCatalogue().catch(() => null),
        ]);
        if (cat && (cat.boards.length > 0 || cat.gradeConfigs.length > 0)) {
          setCatalogue(cat);
        }
        if (state.onboardingStatus !== "complete" || !state.academic) {
          setBlocked(t("onboardingFirst"));
          return;
        }
        if (state.kind === "guardian" && state.effectiveAccess === false) {
          setBlocked(t("consentBlocked"));
          return;
        }
        setBlocked(null);
        const academic = state.academic;
        const next: FormState = {
          boardId: (academic.boardId as BoardId) ?? "cbse",
          grade: ((academic.grade as Grade) ?? 6) as Grade,
          streamId: (academic.streamId as string | null) ?? null,
          interfaceLanguage:
            (academic.interfaceLanguage as LanguageCode) ?? (locale as LanguageCode),
          contentLanguages: (academic.contentLanguages as LanguageCode[])?.length
            ? (academic.contentLanguages as LanguageCode[])
            : ["en"],
          learningPreferences: (academic.learningPreferences as LearningPreferenceId[]) ?? [],
        };
        setForm(next);
        setSaved({
          learningProgram: "school",
          boardId: next.boardId,
          grade: next.grade,
          streamId: next.streamId,
          interfaceLanguage: next.interfaceLanguage,
          contentLanguages: next.contentLanguages,
          learningPreferences: next.learningPreferences,
        });
      } catch (caught) {
        const code = accountErrorCode(caught);
        setBlocked(code === "permission-denied" ? t("consentBlocked") : t("loadError"));
      } finally {
        setLoading(false);
      }
    },
    [locale, t],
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
        const { getMyAccount } = await import("@/services/accounts/account-service");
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
          const target = learnerId ?? dashboard.learners.find((l) => l.effectiveAccess)?.learnerId;
          if (target) {
            void load(target);
            return;
          }
          setLoading(false);
          return;
        }
        void load(undefined);
      } catch {
        if (!cancelled) void load(undefined);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [status, router, load, learnerId, t]);

  const majorChange =
    saved !== null &&
    form !== null &&
    (saved.boardId !== form.boardId ||
      saved.grade !== form.grade ||
      saved.streamId !== form.streamId);

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    if (!form) return;
    if (majorChange && !confirming) {
      setConfirming(true);
      return;
    }
    setError(null);
    setNotice(null);
    setBusy(true);
    // Local re-derivation (catalogue consts below are render-derived).
    const configuredStreams = catalogue
      ? (catalogue.gradeConfigs.find((g) => g.boardId === form.boardId && g.grade === form.grade)
          ?.streamIds ?? [])
      : isStreamRequiredGrade(form.grade)
        ? [...SENIOR_SECONDARY_STREAMS]
        : [];
    try {
      const result = await updateAcademicPreferences(
        {
          boardId: form.boardId,
          grade: form.grade,
          streamId: configuredStreams.length > 0 ? form.streamId : null,
          interfaceLanguage: form.interfaceLanguage,
          contentLanguages: form.contentLanguages,
          learningPreferences: form.learningPreferences,
        },
        learnerId ?? undefined,
      );
      setSaved(result.academic);
      setConfirming(false);
      setNotice(t("saved"));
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
            <Link href="/onboarding" className={buttonStyles({ size: "md" })}>
              {t("openOnboarding")}
            </Link>
          )}
          <Link href="/account" className={buttonStyles({ variant: "ghost", size: "md" })}>
            {t("backToAccount")}
          </Link>
        </div>
      </div>
    );
  }

  if (!form || !saved) {
    return <p className="text-sm text-muted">{t("loadError")}</p>;
  }

  const themeId = getThemeIdForGrade(form.grade);

  // Catalogue-derived options (Phase 5J.5) with config fallback; the saved
  // board/grade/stream always remain selectable even if since archived.
  const catalogueBoardOptions = catalogue
    ? [
        ...new Map([
          ...catalogue.boards.map(
            (b) =>
              [
                b.id,
                (locale === "hi" ? b.nameHi || b.nameEn : b.nameEn || b.nameHi) ||
                  b.shortName ||
                  b.code ||
                  b.id,
              ] as const,
          ),
          ...catalogue.gradeConfigs.map((g) => [g.boardId, g.boardId] as const),
          ...(saved && !catalogue.boards.some((b) => b.id === saved.boardId)
            ? [[saved.boardId, saved.boardId] as const]
            : []),
        ]).entries(),
      ].map(([id, label]) => ({ id, label }))
    : BOARD_DEFINITIONS.map((b) => ({ id: b.id as string, label: b.shortName }));
  const catalogueGrades = catalogue
    ? [
        ...new Set([
          ...catalogue.gradeConfigs.filter((g) => g.boardId === form.boardId).map((g) => g.grade),
          form.grade,
        ]),
      ].sort((a, b) => a - b)
    : GRADE_DEFINITIONS.map((g) => g.id as number);
  const catalogueStreamIds = catalogue
    ? (catalogue.gradeConfigs.find((g) => g.boardId === form.boardId && g.grade === form.grade)
        ?.streamIds ?? [])
    : isStreamRequiredGrade(form.grade)
      ? [...SENIOR_SECONDARY_STREAMS]
      : [];
  const streamRequired = catalogue ? catalogueStreamIds.length > 0 : isStreamRequiredGrade(form.grade);
  const streamLabel = (id: string) => {
    const s = catalogue?.streams.find((x) => x.id === id || x.code === id);
    return (
      (locale === "hi" ? s?.nameHi || s?.nameEn : s?.nameEn || s?.nameHi) ||
      tOnb(`stream_${id}` as never) ||
      id
    );
  };

  return (
    <div className="space-y-5">
      <DevEnvironmentNotice compact />
      <AuthErrorAlert message={error} />
      <AuthSuccessAlert message={notice} />

      {learners && learners.length > 0 ? (
        <fieldset>
          <legend className="text-sm font-bold text-ink">{tOnb("selectLearner")}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {learners.map((learner) => (
              <Link
                key={learner.learnerId}
                href={`/profile?learnerId=${encodeURIComponent(learner.learnerId)}`}
                aria-disabled={!learner.effectiveAccess || undefined}
                className={cn(
                  buttonStyles({
                    variant: learner.effectiveAccess ? "soft" : "secondary",
                    size: "sm",
                  }),
                  !learner.effectiveAccess && "pointer-events-none opacity-50",
                )}
              >
                {learner.displayName ?? learner.learnerId}
              </Link>
            ))}
          </div>
        </fieldset>
      ) : null}

      <form onSubmit={handleSave} noValidate className="space-y-5" aria-busy={busy}>
        <fieldset className="space-y-2">
          <legend className="text-sm font-bold text-ink">{t("board")}</legend>
          <div className="flex flex-wrap gap-2">
            {catalogueBoardOptions.map((board) => (
              <button
                key={board.id}
                type="button"
                aria-pressed={form.boardId === board.id}
                onClick={() => setForm((f) => (f ? { ...f, boardId: board.id, streamId: null } : f))}
                className={buttonStyles({
                  variant: form.boardId === board.id ? "soft" : "secondary",
                  size: "sm",
                })}
              >
                {board.label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="text-sm font-bold text-ink">{t("grade")}</legend>
          <div className="grid grid-cols-6 gap-2" role="radiogroup" aria-label={t("grade")}>
            {catalogueGrades.map((grade) => (
              <button
                key={grade}
                type="button"
                role="radio"
                aria-checked={form.grade === grade}
                onClick={() =>
                  setForm((f) => (f ? { ...f, grade: grade as Grade, streamId: null } : f))
                }
                className={cn(
                  "min-h-11 rounded-xl border text-sm font-extrabold transition-colors",
                  form.grade === grade
                    ? "border-brand bg-brand text-on-brand"
                    : "border-border bg-surface text-ink-soft hover:border-border-strong",
                )}
              >
                {grade}
              </button>
            ))}
          </div>
        </fieldset>

        {streamRequired ? (
          <fieldset className="space-y-2">
            <legend className="text-sm font-bold text-ink">{t("stream")}</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {catalogueStreamIds.map((stream) => (
                <button
                  key={stream}
                  type="button"
                  aria-pressed={form.streamId === stream}
                  onClick={() => setForm((f) => (f ? { ...f, streamId: stream } : f))}
                  className={buttonStyles({
                    variant: form.streamId === stream ? "soft" : "secondary",
                    size: "md",
                    className: "justify-start capitalize",
                  })}
                >
                  {streamLabel(stream)}
                </button>
              ))}
            </div>
          </fieldset>
        ) : null}

        <fieldset className="space-y-2">
          <legend className="text-sm font-bold text-ink">{t("interfaceLanguage")}</legend>
          <div className="flex gap-2">
            {ONBOARDING_INTERFACE_LANGUAGES.map((lang) => (
              <button
                key={lang}
                type="button"
                aria-pressed={form.interfaceLanguage === lang}
                onClick={() => setForm((f) => (f ? { ...f, interfaceLanguage: lang } : f))}
                className={buttonStyles({
                  variant: form.interfaceLanguage === lang ? "soft" : "secondary",
                  size: "md",
                })}
              >
                {lang === "en" ? "English" : "हिन्दी"}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="text-sm font-bold text-ink">{t("contentLanguages")}</legend>
          <div className="flex flex-wrap gap-2">
            {ONBOARDING_CONTENT_LANGUAGES.map((lang) => {
              const checked = form.contentLanguages.includes(lang);
              return (
                <label
                  key={lang}
                  className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface px-3.5 text-sm font-semibold text-ink-soft"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setForm((f) =>
                        f
                          ? {
                              ...f,
                              contentLanguages: checked
                                ? f.contentLanguages.filter((l) => l !== lang)
                                : [...f.contentLanguages, lang],
                            }
                          : f,
                      )
                    }
                    className="size-4 accent-brand"
                  />
                  {lang === "en" ? "English" : "हिन्दी"}
                </label>
              );
            })}
          </div>
          {form.contentLanguages.length === 0 ? (
            <p role="alert" className="text-xs font-semibold text-danger">
              {tOnb("contentLanguageRequired")}
            </p>
          ) : null}
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="text-sm font-bold text-ink">{t("preferences")}</legend>
          <div className="flex flex-wrap gap-2">
            {LEARNING_PREFERENCE_IDS.map((pref) => {
              const checked = form.learningPreferences.includes(pref);
              return (
                <label
                  key={pref}
                  className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface px-3.5 text-sm font-semibold text-ink-soft"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setForm((f) =>
                        f
                          ? {
                              ...f,
                              learningPreferences: checked
                                ? f.learningPreferences.filter((p) => p !== pref)
                                : [...f.learningPreferences, pref],
                            }
                          : f,
                      )
                    }
                    className="size-4 accent-brand"
                  />
                  {tOnb(`pref_${pref}` as never)}
                </label>
              );
            })}
          </div>
        </fieldset>

        <p className="flex items-center gap-2 text-sm text-muted">
          <Icon name="sparkles" size={16} className="shrink-0 text-brand-strong" />
          <span>
            {t("themeForGrade")}: <strong className="text-ink">{tt(`${themeId}.name`)}</strong>
          </span>
          <Badge variant="neutral">{t("themeNote")}</Badge>
        </p>

        {confirming && majorChange ? (
          <div
            role="alert"
            className="rounded-xl border border-warning/30 bg-warning-soft/70 px-4 py-3 text-sm font-semibold text-warning"
          >
            {t("majorChangeConfirm")}
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button
            type="submit"
            size="lg"
            disabled={
              busy ||
              form.contentLanguages.length === 0 ||
              (streamRequired && !form.streamId)
            }
          >
            {busy ? t("saving") : confirming && majorChange ? t("confirmSave") : t("save")}
          </Button>
          {confirming ? (
            <Button
              type="button"
              variant="ghost"
              size="lg"
              disabled={busy}
              onClick={() => setConfirming(false)}
            >
              {t("cancel")}
            </Button>
          ) : null}
          <Link href="/dashboard" className={buttonStyles({ variant: "ghost", size: "lg" })}>
            {t("backToDashboard")}
          </Link>
        </div>
      </form>
    </div>
  );
}
