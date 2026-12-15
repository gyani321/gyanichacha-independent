"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button, buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { Badge } from "@/components/ui/badge";
import { AuthErrorAlert } from "./auth-ui";
import { useAuth } from "./auth-provider";
import {
  accountErrorCode,
  clearAdultSignupIntent,
  clearSignupIntents,
  getMyAccount,
  hasAdultSignupIntent,
  isContributorSignupIntent,
  requestProvisioning,
  type MyAccount,
} from "@/services/accounts/account-service";
import { adminLandingPath, isStaffRole } from "@/lib/auth/resolve-home";
import { getFirebaseCapabilities } from "@/lib/firebase/capabilities";
import { getFirebaseEnvRecord } from "@/lib/firebase/config";

/**
 * Account setup panel (Phase 5J.5 simplified auth).
 *
 * Verified adult learners are provisioned automatically by the trusted
 * backend call on their first verified sign-in (home-service) — this panel
 * never asks account-type questions. It only renders:
 * - a one-time auto-provision attempt when the signup adult intent survives
 *   in this browser session (e.g. verification finished via the email link),
 * - a single adult-confirmation fallback for migration (legacy accounts /
 *   lost session intent) — choosing "set up as adult learner" is the only
 *   self-service path now; parent provisioning UI is deferred (existing
 *   parent accounts keep working, records/consent machinery retained),
 * - the awaiting-approval state for cloud users without staging membership,
 * - ready/blocked/staff states for provisioned accounts.
 * The server (`requestAccountProvisioning`) is authoritative: idempotent,
 * type-locked, claim-converging, never escalating.
 */
export function AccountProvisioning() {
  const t = useTranslations("auth.account");
  const te = useTranslations("auth.errors");
  const locale = useLocale();
  const { status, user } = useAuth();

  const [account, setAccount] = useState<MyAccount | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [adultConfirmed, setAdultConfirmed] = useState(false);
  const autoTried = useRef(false);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setAccount(await getMyAccount());
    } catch {
      setAccount({ provisioned: false, reason: "unavailable" });
    } finally {
      setLoading(false);
    }
  }, []);

  const provisionAdult = useCallback(async () => {
    setError(null);
    setBusy(true);
    try {
      await requestProvisioning("adult-learner", locale, true);
      clearSignupIntents();
      await reload();
    } catch (caught) {
      const code = accountErrorCode(caught);
      setError(code === "failed-precondition" ? te("email-verification-required") : te("unknown"));
    } finally {
      setBusy(false);
    }
  }, [locale, reload, te]);

  useEffect(() => {
    if (!getFirebaseCapabilities(getFirebaseEnvRecord()).functions) {
      return;
    }
    if (status !== "authenticated" && status !== "verification-required") {
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        let accountResult = await getMyAccount();
        if (cancelled) return;
        // One-time auto-provision when the signup intent is present in this
        // session (home-service normally consumes it at login; this covers
        // verification completed through the email link in this browser).
        if (
          !autoTried.current &&
          !accountResult.provisioned &&
          accountResult.reason === "not-provisioned" &&
          user?.emailVerified &&
          hasAdultSignupIntent() &&
          !isContributorSignupIntent()
        ) {
          autoTried.current = true;
          try {
            await requestProvisioning("adult-learner", locale, true);
            clearAdultSignupIntent();
            accountResult = await getMyAccount();
          } catch {
            // Fall through: the setup panel below offers the same action.
          }
        }
        if (!cancelled) {
          setAccount(accountResult);
        }
      } catch {
        if (!cancelled) {
          setAccount({ provisioned: false, reason: "unavailable" });
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // user?.emailVerified is the trigger; user object identity churns.
  }, [status, user?.emailVerified, locale]);

  if (status !== "authenticated" && status !== "verification-required") {
    return null;
  }

  if (!getFirebaseCapabilities(getFirebaseEnvRecord()).functions) {
    return (
      <section
        aria-labelledby="cloud-awaiting-heading"
        className="rounded-2xl border border-border bg-surface px-4 py-4"
      >
        <h2
          id="cloud-awaiting-heading"
          className="flex items-center gap-2 font-display text-base font-extrabold text-ink"
        >
          <Icon name="lock" size={18} className="text-brand-strong" />
          {t("cloudTitle")}
        </h2>
        <p className="mt-1.5 text-sm leading-6 text-muted">{t("cloudBody")}</p>
      </section>
    );
  }

  if (loading) {
    return (
      <div
        aria-busy="true"
        className="rounded-2xl border border-border bg-surface px-4 py-4 text-sm font-semibold text-muted"
      >
        {t("provisionLoading")}
      </div>
    );
  }

  if (!account?.provisioned) {
    if (account?.reason === "awaiting-backend-provisioning") {
      return (
        <section
          aria-labelledby="awaiting-provisioning-heading"
          className="rounded-2xl border border-border bg-surface px-4 py-4"
        >
          <h2
            id="awaiting-provisioning-heading"
            className="flex items-center gap-2 font-display text-base font-extrabold text-ink"
          >
            <Icon name="lock" size={18} className="text-brand-strong" />
            {t("cloudTitle")}
          </h2>
          <p className="mt-1.5 text-sm leading-6 text-muted">{t("cloudBody")}</p>
          <p className="mt-2 text-sm leading-6 text-muted">{t("cloudBackendUnavailable")}</p>
        </section>
      );
    }
    if (account?.reason === "unavailable") {
      return (
        <section
          aria-labelledby="account-unavailable-heading"
          className="rounded-2xl border border-border bg-surface px-4 py-4"
        >
          <h2
            id="account-unavailable-heading"
            className="font-display text-base font-extrabold text-ink"
          >
            {t("accountUnavailableTitle")}
          </h2>
          <p className="mt-1.5 text-sm leading-6 text-muted">{t("accountUnavailableBody")}</p>
          <Button
            type="button"
            variant="secondary"
            size="md"
            className="mt-3"
            disabled={busy}
            onClick={() => void reload()}
          >
            {t("retry")}
          </Button>
        </section>
      );
    }
    const needsVerification = !user?.emailVerified;
    return (
      <section
        aria-labelledby="provision-heading"
        className="rounded-2xl border border-border bg-surface px-4 py-4"
      >
        <AuthErrorAlert message={error} />
        <h2
          id="provision-heading"
          className="flex items-center gap-2 font-display text-base font-extrabold text-ink"
        >
          <Icon name="badge" size={18} className="text-brand-strong" />
          {t("provisionTitle")}
        </h2>
        <p className="mt-1.5 text-sm leading-6 text-muted">
          {needsVerification ? t("provisionNeedsVerification") : t("provisionBody")}
        </p>
        {needsVerification ? (
          <Link
            href="/verify-email"
            className={buttonStyles({ variant: "accent", size: "md", className: "mt-3" })}
          >
            {t("verifyCta")}
          </Link>
        ) : (
          <div className="mt-3 space-y-3">
            <label className="flex min-h-11 cursor-pointer items-start gap-2 text-sm font-semibold text-ink-soft">
              <input
                id="provision-adult-confirm"
                type="checkbox"
                checked={adultConfirmed}
                onChange={(event) => setAdultConfirmed(event.target.checked)}
                className="mt-0.5 size-4 shrink-0 accent-brand"
              />
              <span>{t("adultConfirmLabel")}</span>
            </label>
            <Button
              type="button"
              size="lg"
              disabled={busy || !adultConfirmed}
              onClick={() => void provisionAdult()}
            >
              {busy ? t("provisionLoading") : t("setupAdultAccount")}
            </Button>
          </div>
        )}
      </section>
    );
  }

  const isParent = account.role === "parent" || account.accountKind === "parent";
  const isContributor = account.role === "contributor" || account.accountKind === "contributor";
  const staffRole = isStaffRole(account.role) ? account.role : null;
  const isBlocked = !!account.accountStatus && account.accountStatus !== "active";

  if (isBlocked) {
    return (
      <section
        aria-labelledby="blocked-heading"
        className="rounded-2xl border border-danger/30 bg-danger-soft/40 px-4 py-4"
      >
        <h2
          id="blocked-heading"
          className="flex items-center gap-2 font-display text-base font-extrabold text-ink"
        >
          <Icon name="lock" size={18} className="text-danger" />
          {t("blockedTitle")}
        </h2>
        <p className="mt-1.5 text-sm leading-6 text-muted">{t("blockedBody")}</p>
      </section>
    );
  }

  if (staffRole) {
    return (
      <section
        aria-labelledby="staff-heading"
        className="rounded-2xl border border-border bg-surface px-4 py-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="staff-heading"
            className="flex items-center gap-2 font-display text-base font-extrabold text-ink"
          >
            <Icon name="badge" size={18} className="text-brand-strong" />
            {t("provisionedTitle")}
          </h2>
          <Badge variant="brand">{staffRole}</Badge>
        </div>
        <p className="mt-1.5 text-sm leading-6 text-muted">{t("provisionedStaffBody")}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href={adminLandingPath(staffRole)} className={buttonStyles({ size: "md" })}>
            {t("openAdminWorkspace")}
            <Icon name="arrow-right" size={16} />
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="provisioned-heading"
      className="rounded-2xl border border-border bg-surface px-4 py-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="provisioned-heading"
          className="flex items-center gap-2 font-display text-base font-extrabold text-ink"
        >
          <Icon name="check" size={18} className="text-success" />
          {t("provisionedTitle")}
        </h2>
        <Badge variant="success">
          {isParent ? t("parentRole") : isContributor ? "Contributor" : (account.role ?? t("studentRole"))}
        </Badge>
      </div>
      <p className="mt-1.5 text-sm leading-6 text-muted">
        {isParent
          ? t("provisionedParentBody")
          : isContributor
            ? t("provisionedContributorBody")
            : t("provisionedStudentBody")}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {isParent ? (
          <>
            <Link href="/parent" className={buttonStyles({ size: "md" })}>
              {t("openParentDashboard")}
              <Icon name="arrow-right" size={16} />
            </Link>
            <Link href="/onboarding" className={buttonStyles({ variant: "ghost", size: "md" })}>
              {t("openOnboarding")}
            </Link>
          </>
        ) : isContributor ? (
          <Link href="/contributor" className={buttonStyles({ size: "md" })}>
            {t("openContributorStudio")}
            <Icon name="arrow-right" size={16} />
          </Link>
        ) : (
          <>
            <Link href="/onboarding" className={buttonStyles({ size: "md" })}>
              {t("openOnboarding")}
              <Icon name="arrow-right" size={16} />
            </Link>
            <Link href="/dashboard" className={buttonStyles({ variant: "ghost", size: "md" })}>
              {t("openDashboard")}
            </Link>
          </>
        )}
      </div>
    </section>
  );
}
