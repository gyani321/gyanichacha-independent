"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button, buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { Badge } from "@/components/ui/badge";
import { AuthErrorAlert } from "./auth-ui";
import { useAuth } from "./auth-provider";
import {
  accountErrorCode,
  getMyAccount,
  requestProvisioning,
  type AccountType,
  type MyAccount,
} from "@/services/accounts/account-service";
import { adminLandingPath, isStaffRole } from "@/lib/auth/resolve-home";
import { getFirebaseCapabilities } from "@/lib/firebase/capabilities";
import { getFirebaseEnvRecord } from "@/lib/firebase/config";

/**
 * Server-provisioning panel for the temporary account page. Provisioning is
 * performed by the `requestAccountProvisioning` callable (Admin SDK,
 * emulator-only in this phase); the client cannot set roles directly.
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
  const [intent, setIntent] = useState<AccountType | null>(null);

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

  useEffect(() => {
    if (!getFirebaseCapabilities(getFirebaseEnvRecord()).functions) {
      return; // Render guard below handles this mode; no callable is invoked.
    }
    if (status !== "authenticated" && status !== "verification-required") {
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const accountResult = await getMyAccount();
        if (cancelled) return;
        setAccount(accountResult);
        const stored = sessionStorage.getItem("gyani.accountIntent");
        if (stored === "adult-learner" || stored === "parent") {
          setIntent(stored);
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
  }, [status]);

  async function provision(accountType: AccountType) {
    setError(null);
    setBusy(true);
    try {
      await requestProvisioning(accountType, locale);
      sessionStorage.removeItem("gyani.accountIntent");
      await reload();
    } catch (caught) {
      const code = accountErrorCode(caught);
      setError(code === "failed-precondition" ? te("email-verification-required") : te("unknown"));
    } finally {
      setBusy(false);
    }
  }

  if (status !== "authenticated" && status !== "verification-required") {
    return null;
  }

  // Defense in depth (Phase 5J): without deployed Functions there is no
  // trusted provisioning callable to invoke — never fire doomed requests.
  // The account view renders the full restricted cloud hub instead.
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
    // Spark staging gate (Phase 5J.1): verified Auth identity without
    // authorized staging membership waits here — never type selection.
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
    // Backend failure is distinct from an unprovisioned account: show a
    // recoverable error instead of account-type selection.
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
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              size="lg"
              className="flex-1"
              disabled={busy}
              aria-pressed={intent === "adult-learner"}
              onClick={() => void provision("adult-learner")}
            >
              {t("provisionAsAdult")}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="lg"
              className="flex-1"
              disabled={busy}
              aria-pressed={intent === "parent"}
              onClick={() => void provision("parent")}
            >
              {t("provisionAsParent")}
            </Button>
          </div>
        )}
      </section>
    );
  }

  const isParent = account.role === "parent" || account.accountKind === "parent";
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
    // Staff never see learner/parent provisioning or onboarding actions.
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
          {isParent ? t("parentRole") : (account.role ?? t("studentRole"))}
        </Badge>
      </div>
      <p className="mt-1.5 text-sm leading-6 text-muted">
        {isParent ? t("provisionedParentBody") : t("provisionedStudentBody")}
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
