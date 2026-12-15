"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { Button, buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { AuthErrorAlert, AuthSuccessAlert, DevEnvironmentNotice } from "./auth-ui";
import { useAuth } from "./auth-provider";
import { mapAuthError, signOutCurrentUser } from "@/services/auth";
import { signedInHomePathBounded } from "@/services/accounts/home-service";
import { getFirebaseEnvRecord } from "@/lib/firebase/config";
import { getFirebaseMode } from "@/lib/firebase/emulators";
import { cn } from "@/lib/utils";

export function VerifyView() {
  const t = useTranslations("auth.verify");
  const te = useTranslations("auth.errors");
  const router = useRouter();
  const { status, user, verificationCooldownSeconds, refreshUser, resendVerification } = useAuth();

  const [busy, setBusy] = useState<"resend" | "refresh" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
    }
  }, [status, router]);

  if (status === "initializing") {
    return (
      <div aria-busy="true" className="space-y-3">
        <p className="text-sm font-semibold text-muted">{t("loading")}</p>
        <div className="h-12 animate-pulse rounded-xl bg-surface-muted" />
      </div>
    );
  }

  if (status === "error") {
    // Auth-state failure must be visible and recoverable — never an
    // indefinite "redirecting" message (F-11).
    return (
      <div className="space-y-4">
        <AuthErrorAlert message={te("unknown")} />
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={() => window.location.reload()}
          >
            {t("retry")}
          </Button>
          <Link href="/login" className={buttonStyles({ variant: "ghost", size: "md" })}>
            {t("backToLogin")}
          </Link>
        </div>
      </div>
    );
  }

  if (!user) {
    return <p className="text-sm text-muted">{t("redirecting")}</p>;
  }

  async function handleResend() {
    setError(null);
    setNotice(null);
    setBusy("resend");
    try {
      await resendVerification();
      setNotice(t("resent"));
    } catch (caught) {
      setError(te(mapAuthError(caught).category as never));
    } finally {
      setBusy(null);
    }
  }

  async function handleRefresh() {
    setError(null);
    setNotice(null);
    setBusy("refresh");
    try {
      const verified = await refreshUser();
      if (verified) {
        // Phase 5J.5: verified adults are provisioned automatically by the
        // trusted backend (home-service) and routed to their home — no
        // intermediate account-type step.
        router.push(await signedInHomePathBounded());
        return;
      }
      setNotice(t("notVerifiedYet"));
    } catch (caught) {
      setError(te(mapAuthError(caught).category as never));
    } finally {
      setBusy(null);
    }
  }

  async function handleSignOut() {
    await signOutCurrentUser().catch(() => undefined);
    router.push("/");
  }

  const cooldown = verificationCooldownSeconds > 0;
  // Emulator-specific verification guidance must never show in cloud modes
  // (Phase 5B.1F): real verification emails are sent by Firebase Auth.
  const emulatorMode = getFirebaseMode(getFirebaseEnvRecord()) === "emulator";

  return (
    <div className="space-y-5">
      <DevEnvironmentNotice />
      <AuthErrorAlert message={error} />
      <AuthSuccessAlert message={notice} />

      <p className="flex items-start gap-2 rounded-xl bg-brand-soft/60 px-4 py-3 text-sm leading-6 text-brand-strong">
        <Icon name="mail" size={18} className="mt-0.5 shrink-0" />
        <span>
          {t("sentTo", { email: user.email ?? "—" })}
          {emulatorMode ? <span className="mt-1 block text-xs">{t("emulatorNote")}</span> : null}
        </span>
      </p>

      <div className="space-y-3">
        <Button
          type="button"
          variant="secondary"
          size="lg"
          className="w-full"
          disabled={busy !== null || cooldown}
          aria-disabled={cooldown || undefined}
          onClick={() => void handleResend()}
        >
          {busy === "resend"
            ? t("sending")
            : cooldown
              ? t("resendIn", { seconds: verificationCooldownSeconds })
              : t("resend")}
        </Button>
        <Button
          type="button"
          size="lg"
          className="w-full"
          disabled={busy !== null}
          onClick={() => void handleRefresh()}
        >
          {busy === "refresh" ? t("checking") : t("checkNow")}
        </Button>
        <Link
          href="/account"
          aria-disabled={status !== "authenticated" || undefined}
          className={cn(
            buttonStyles({ variant: "ghost", size: "lg", className: "w-full" }),
            status !== "authenticated" && "pointer-events-none opacity-50",
          )}
        >
          {t("continueToAccount")}
        </Link>
      </div>

      <button
        type="button"
        onClick={() => void handleSignOut()}
        className="mx-auto block min-h-11 text-sm font-bold text-brand-strong hover:underline"
      >
        {t("signOut")}
      </button>
    </div>
  );
}
