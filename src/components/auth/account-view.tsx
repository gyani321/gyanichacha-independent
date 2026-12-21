"use client";

import {PrivacyControls} from "./privacy-controls";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { Button, buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { Badge } from "@/components/ui/badge";
import { AuthErrorAlert } from "./auth-ui";
import { useAuth } from "./auth-provider";
import { AccountProvisioning } from "./account-provisioning";
import { CloudAccountHub } from "./cloud-account-hub";
import { mapAuthError, signOutCurrentUser } from "@/services/auth";
import { getFirebaseCapabilities } from "@/lib/firebase/capabilities";
import { getFirebaseEnvRecord } from "@/lib/firebase/config";
import { getFirebaseEnvironmentInfo } from "@/lib/firebase/emulators";

/**
 * Temporary post-authentication account page (Phase 4B.2).
 *
 * UX guard only: unauthenticated visitors are redirected, but no protected
 * data is exposed by this client check — the page reads only the signed-in
 * user's own Firebase Auth profile fields. No Firestore profile exists yet
 * and no roles are assigned here.
 */
export function AccountView() {
  const t = useTranslations("auth.account");
  const te = useTranslations("auth.errors");
  const router = useRouter();
  const { status, user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Only a genuinely signed-out session redirects to login. An auth-state
    // error is a recoverable backend problem, not a missing session, and
    // must not loop login → account → login.
    if (status === "unauthenticated") {
      router.replace("/login");
    }
  }, [status, router]);

  if (status === "error") {
    return (
      <div className="space-y-4">
        <div
          role="alert"
          className="rounded-xl border border-warning/30 bg-warning-soft/70 px-4 py-3"
        >
          <p className="font-display text-base font-extrabold text-ink">
            {t("accountUnavailableTitle")}
          </p>
          <p className="mt-1 text-sm leading-6 text-muted">{t("accountUnavailableBody")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={() => window.location.reload()}
          >
            {t("retry")}
          </Button>
          <Link href="/" className={buttonStyles({ variant: "ghost", size: "md" })}>
            {t("backHome")}
          </Link>
        </div>
      </div>
    );
  }

  if (status === "initializing" || !user) {
    return (
      <div aria-busy="true" className="space-y-3" role="status">
        <p className="text-sm font-semibold text-muted">{t("loading")}</p>
        <div className="h-28 animate-pulse rounded-2xl bg-surface-muted" />
      </div>
    );
  }

  async function handleLogout() {
    setError(null);
    setBusy(true);
    try {
      await signOutCurrentUser();
      router.push("/");
    } catch (caught) {
      setError(te(mapAuthError(caught).category as never));
      setBusy(false);
    }
  }

  const rows: readonly [string, string][] = [
    [t("displayName"), user.displayName ?? t("notSet")],
    [t("email"), user.email ?? t("notSet")],
    [t("provider"), user.providers.join(", ") || t("notSet")],
  ];

  return (
    <div className="space-y-5">
      <AuthErrorAlert message={error} />

      {status === "verification-required" ? (
        <div className="flex flex-col gap-3 rounded-xl border border-warning/30 bg-warning-soft/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2 text-sm font-semibold text-warning">
            <Icon name="mail" size={17} className="mt-0.5 shrink-0" />
            {t("verifyBanner")}
          </p>
          <Link
            href="/verify-email"
            className={buttonStyles({ variant: "accent", size: "sm", className: "shrink-0" })}
          >
            {t("verifyCta")}
          </Link>
        </div>
      ) : null}

      <dl className="divide-y divide-border rounded-2xl border border-border bg-surface">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
          >
            <dt className="text-xs font-bold uppercase tracking-wide text-muted">{label}</dt>
            <dd className="min-w-0 truncate text-sm font-semibold text-ink">{value}</dd>
          </div>
        ))}
        <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <dt className="text-xs font-bold uppercase tracking-wide text-muted">
            {t("emailStatus")}
          </dt>
          <dd>
            <Badge variant={user.emailVerified ? "success" : "warning"}>
              {user.emailVerified ? t("verified") : t("notVerified")}
            </Badge>
          </dd>
        </div>
      </dl>
      {user.emailVerified && <PrivacyControls/>}

      {getFirebaseCapabilities(getFirebaseEnvRecord()).functions ? (
        <AccountProvisioning />
      ) : (
        <CloudAccountHub
          email={user.email}
          displayName={user.displayName}
          emailVerified={user.emailVerified}
          providers={user.providers}
          environmentLabel={`${getFirebaseEnvironmentInfo(getFirebaseEnvRecord()).mode} · ${getFirebaseEnvironmentInfo(getFirebaseEnvRecord()).projectId}`}
        />
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button
          type="button"
          variant="secondary"
          size="lg"
          className="flex-1"
          disabled={busy}
          onClick={() => void handleLogout()}
        >
          {busy ? t("signingOut") : t("logout")}
        </Button>
        <Link
          href="/"
          className={buttonStyles({ variant: "ghost", size: "lg", className: "flex-1" })}
        >
          {t("backHome")}
        </Link>
      </div>
    </div>
  );
}
