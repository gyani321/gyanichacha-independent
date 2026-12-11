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
    try {
      setAccount(await getMyAccount());
    } catch {
      setAccount({ provisioned: false, reason: "unavailable" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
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

  const isParent = account.role === "parent";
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
          {isParent
            ? t("parentRole")
            : account.role === "student"
              ? t("studentRole")
              : (account.role ?? t("studentRole"))}
        </Badge>
      </div>
      <p className="mt-1.5 text-sm leading-6 text-muted">
        {isParent ? t("provisionedParentBody") : t("provisionedStudentBody")}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href="/onboarding" className={buttonStyles({ size: "md" })}>
          {t("openOnboarding")}
          <Icon name="arrow-right" size={16} />
        </Link>
        <Link href="/dashboard" className={buttonStyles({ variant: "ghost", size: "md" })}>
          {t("openDashboard")}
        </Link>
        {isParent ? (
          <Link href="/parent" className={buttonStyles({ variant: "secondary", size: "md" })}>
            {t("openParentDashboard")}
          </Link>
        ) : null}
      </div>
    </section>
  );
}
