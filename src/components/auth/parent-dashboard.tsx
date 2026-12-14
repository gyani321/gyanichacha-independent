"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { Button, buttonStyles } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icons";
import { AuthErrorAlert, AuthSuccessAlert, AuthTextInput, DevEnvironmentNotice } from "./auth-ui";
import { useAuth } from "./auth-provider";
import {
  accountErrorCode,
  createGuardianLearner,
  declineLearnerConsent,
  getGuardianDashboard,
  grantLearnerConsent,
  syntheticVerifyGuardian,
  withdrawLearnerConsent,
  type GuardianLearner,
} from "@/services/accounts/account-service";
import { cn } from "@/lib/utils";

const STATUS_KEYS: Record<string, string> = {
  pending_verification: "stPendingVerification",
  pending_consent: "stPendingConsent",
  granted: "stGranted",
  declined: "stDeclined",
  withdrawn: "stWithdrawn",
  expired: "stExpired",
};

function statusBadgeVariant(status: string): "success" | "warning" | "neutral" {
  if (status === "granted") return "success";
  if (status === "pending_verification" || status === "pending_consent") return "warning";
  return "neutral";
}

/**
 * Parent dashboard foundation (Phase 4B.3). All data comes from server
 * callables; consent transitions are server-enforced. Synthetic
 * verification is an emulator-only test fixture, clearly labelled.
 */
export function ParentDashboard() {
  const t = useTranslations("auth.parent");
  const te = useTranslations("auth.errors");
  const router = useRouter();
  const { status } = useAuth();

  const [learners, setLearners] = useState<readonly GuardianLearner[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const requestSeq = useRef(0);

  const reload = useCallback(async () => {
    const seq = ++requestSeq.current;
    try {
      const dashboard = await getGuardianDashboard();
      if (seq !== requestSeq.current) return;
      setLearners(dashboard.learners);
      setForbidden(false);
      setLoadFailed(false);
    } catch (caught) {
      if (seq !== requestSeq.current) return;
      if (accountErrorCode(caught) === "permission-denied") {
        setForbidden(true);
      } else {
        setLoadFailed(true);
      }
      setError(te("unknown"));
    }
  }, [te]);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
      return;
    }
    if (status === "initializing") {
      return;
    }
    // "error" also attempts the load so failures surface as the retryable
    // error state instead of a login redirect loop.
    const seq = ++requestSeq.current;
    let cancelled = false;
    (async () => {
      try {
        const dashboard = await getGuardianDashboard();
        if (!cancelled && seq === requestSeq.current) {
          setLearners(dashboard.learners);
          setForbidden(false);
          setLoadFailed(false);
        }
      } catch (caught) {
        if (!cancelled && seq === requestSeq.current) {
          if (accountErrorCode(caught) === "permission-denied") {
            setForbidden(true);
          } else {
            setLoadFailed(true);
          }
          setError(te("unknown"));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [status, router, te]);

  async function runAction(key: string, action: () => Promise<unknown>, doneMessage: string) {
    setError(null);
    setNotice(null);
    setBusyKey(key);
    try {
      await action();
      setNotice(doneMessage);
      await reload();
    } catch (caught) {
      const code = accountErrorCode(caught);
      setError(code === "failed-precondition" ? te("invalid-consent-transition") : te("unknown"));
    } finally {
      setBusyKey(null);
    }
  }

  async function handleAdd(event: FormEvent) {
    event.preventDefault();
    const name = displayName.trim();
    if (!name) {
      setError(te("unknown"));
      return;
    }
    const idempotencyKey =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `learner-${Date.now()}`;
    await runAction("add", () => createGuardianLearner(name, idempotencyKey), t("learnerAdded"));
    setDisplayName("");
  }

  if (status === "initializing" || learners === null) {
    if (forbidden) {
      return (
        <div className="space-y-4">
          <p className="rounded-xl border border-border bg-surface px-4 py-3 text-sm font-semibold text-ink-soft">
            {t("parentOnly")}
          </p>
          <Link href="/account" className={buttonStyles({ variant: "secondary", size: "md" })}>
            {t("backToAccount")}
          </Link>
        </div>
      );
    }
    if (loadFailed) {
      // A failed fetch is an error with retry — never an endless skeleton
      // and never misreported as an empty family (F-08).
      return (
        <div className="space-y-4">
          <AuthErrorAlert message={error ?? te("unknown")} />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={busyKey !== null}
              onClick={() => void reload()}
            >
              {t("retry")}
            </Button>
            <Link href="/account" className={buttonStyles({ variant: "ghost", size: "md" })}>
              {t("backToAccount")}
            </Link>
          </div>
        </div>
      );
    }
    return (
      <div aria-busy="true" role="status" className="space-y-3">
        <p className="text-sm font-semibold text-muted">{t("loading")}</p>
        <div className="h-28 animate-pulse rounded-2xl bg-surface-muted" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <DevEnvironmentNotice />
      <p className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning-soft/70 px-4 py-3 text-xs leading-5 text-warning">
        <Icon name="info" size={16} className="mt-0.5 shrink-0" />
        {t("syntheticNotice")}
      </p>
      <AuthErrorAlert message={error} />
      <AuthSuccessAlert message={notice} />

      <form onSubmit={handleAdd} noValidate className="space-y-3" aria-busy={busyKey === "add"}>
        <h2 className="font-display text-base font-extrabold text-ink">{t("addLearnerTitle")}</h2>
        <AuthTextInput
          id="parent-learner-name"
          label={t("displayName")}
          type="text"
          autoComplete="off"
          required
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          hint={t("displayNameHint")}
        />
        <Button type="submit" size="lg" className="w-full" disabled={busyKey !== null}>
          {busyKey === "add" ? t("adding") : t("addLearner")}
        </Button>
      </form>

      <section aria-labelledby="parent-learners-title">
        <h2 id="parent-learners-title" className="font-display text-base font-extrabold text-ink">
          {t("learnersTitle")}
        </h2>
        {learners.length === 0 ? (
          <p className="mt-2 text-sm leading-6 text-muted">{t("noLearners")}</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {learners.map((learner) => {
              const statusKey = STATUS_KEYS[learner.consentStatus] ?? "stUnknown";
              const busy = busyKey !== null;
              return (
                <li
                  key={learner.learnerId}
                  className="min-w-0 rounded-2xl border border-border bg-surface px-4 py-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="min-w-0 truncate font-display text-base font-extrabold text-ink">
                      {learner.displayName ?? learner.learnerId}
                    </h3>
                    <Badge variant={statusBadgeVariant(learner.consentStatus)}>
                      {t(statusKey as never)}
                    </Badge>
                  </div>
                  <dl className="mt-2 space-y-1 text-xs leading-5 text-muted">
                    <div className="flex justify-between gap-3">
                      <dt>{t("effectiveAccess")}</dt>
                      <dd
                        className={cn(
                          "font-bold",
                          learner.effectiveAccess ? "text-success" : "text-danger",
                        )}
                      >
                        {learner.effectiveAccess ? t("accessYes") : t("accessNo")}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt>{t("linkStatus")}</dt>
                      <dd className="font-semibold text-ink-soft">{learner.linkStatus}</dd>
                    </div>
                    {learner.consentExpiresAt ? (
                      <div className="flex justify-between gap-3">
                        <dt>{t("expiresAt")}</dt>
                        <dd className="font-semibold tabular-nums text-ink-soft">
                          {learner.consentExpiresAt.slice(0, 10)}
                        </dd>
                      </div>
                    ) : null}
                  </dl>

                  <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                    {learner.consentStatus === "pending_verification" ? (
                      <Button
                        type="button"
                        variant="accent"
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          void runAction(
                            learner.learnerId,
                            () => syntheticVerifyGuardian(learner.learnerId),
                            t("syntheticVerified"),
                          )
                        }
                      >
                        {t("syntheticVerify")}
                      </Button>
                    ) : null}
                    {learner.consentStatus === "pending_consent" ? (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            void runAction(
                              learner.learnerId,
                              () => grantLearnerConsent(learner.learnerId),
                              t("consentGranted"),
                            )
                          }
                        >
                          {t("grantConsent")}
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            void runAction(
                              learner.learnerId,
                              () => declineLearnerConsent(learner.learnerId),
                              t("consentDeclined"),
                            )
                          }
                        >
                          {t("declineConsent")}
                        </Button>
                      </>
                    ) : null}
                    {learner.consentStatus === "granted" ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          void runAction(
                            learner.learnerId,
                            () => withdrawLearnerConsent(learner.learnerId),
                            t("consentWithdrawn"),
                          )
                        }
                      >
                        {t("withdrawConsent")}
                      </Button>
                    ) : null}
                  </div>
                  {learner.effectiveAccess ? (
                    <Link
                      href={`/dashboard?learnerId=${encodeURIComponent(learner.learnerId)}`}
                      className={cn(buttonStyles({ variant: "ghost", size: "sm" }), "mt-2")}
                    >
                      {t("openDashboard")}
                      <Icon name="arrow-right" size={15} />
                    </Link>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="rounded-2xl border border-border bg-brand-soft/50 px-4 py-4">
        <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-ink">
          <Icon name="lock" size={17} className="text-brand-strong" />
          {t("consentInfoTitle")}
        </h2>
        <p className="mt-1.5 text-sm leading-6 text-muted">{t("consentInfoBody")}</p>
      </div>

      <Link href="/account" className={buttonStyles({ variant: "ghost", size: "md" })}>
        {t("backToAccount")}
      </Link>
    </div>
  );
}
