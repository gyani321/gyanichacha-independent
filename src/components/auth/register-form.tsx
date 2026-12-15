"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import {
  AuthErrorAlert,
  AuthSuccessAlert,
  AuthTextInput,
  DevEnvironmentNotice,
  GoogleSignInButton,
  OrDivider,
  PasswordInput,
} from "./auth-ui";
import {
  AuthServiceError,
  isPlausibleEmail,
  mapAuthError,
  MIN_PASSWORD_LENGTH,
  registerWithEmail,
  signInWithGoogle,
  validatePasswordPolicy,
} from "@/services/auth";
import { signedInHomePathBounded } from "@/services/accounts/home-service";
import {
  clearAdultSignupIntent,
  isContributorSignupIntent,
  markAdultSignupIntent,
} from "@/services/accounts/account-service";

/**
 * Simplified registration (Phase 5J.5): name, email, password (show/hide) and
 * one adult-confirmation checkbox. No confirm-password, no remember-me, no
 * account-type/eligibility cards — the server provisions an adult-student
 * account automatically after email verification (see home-service).
 * Contributor-purpose signups never auto-provision (approval requires an
 * unprovisioned account).
 */
export function RegisterForm() {
  const t = useTranslations("auth.register");
  const te = useTranslations("auth.errors");
  const tc = useTranslations("auth.common");
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [adultConfirmed, setAdultConfirmed] = useState(false);
  const [busy, setBusy] = useState<"email" | "google" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);

  function showError(category: string) {
    setError(te(category as never));
  }

  function rememberAdultIntent() {
    if (isContributorSignupIntent()) {
      clearAdultSignupIntent();
    } else {
      markAdultSignupIntent();
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setFieldError(null);
    if (!adultConfirmed) {
      setFieldError(te("eligibility-required"));
      return;
    }
    if (!isPlausibleEmail(email)) {
      setFieldError(te("invalid-email"));
      return;
    }
    if (validatePasswordPolicy(password)) {
      setFieldError(te("weak-password"));
      return;
    }
    rememberAdultIntent();
    setBusy("email");
    try {
      const result = await registerWithEmail(email, password, {
        displayName: name || undefined,
      });
      if (!result.verificationSent) {
        setNotice(t("verificationSendFailed"));
      }
      router.push("/verify-email");
    } catch (caught) {
      showError(mapAuthError(caught).category);
    } finally {
      setBusy(null);
    }
  }

  async function handleGoogle() {
    setError(null);
    setNotice(null);
    if (!adultConfirmed) {
      setFieldError(te("eligibility-required"));
      return;
    }
    rememberAdultIntent();
    setBusy("google");
    try {
      const user = await signInWithGoogle({});
      router.push(user.emailVerified ? await signedInHomePathBounded() : "/verify-email");
    } catch (caught) {
      const mapped = caught instanceof AuthServiceError ? caught : mapAuthError(caught);
      if (mapped.category !== "popup-closed") {
        showError(mapped.category);
      }
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      <DevEnvironmentNotice />
      <AuthErrorAlert message={error} />
      <AuthSuccessAlert message={notice} />

      <form onSubmit={handleSubmit} noValidate aria-busy={busy === "email"} className="space-y-4">
        <legend className="sr-only">{t("formLegend")}</legend>
        <AuthTextInput
          id="register-name"
          label={t("name")}
          type="text"
          autoComplete="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          hint={tc("optional")}
        />
        <AuthTextInput
          id="register-email"
          label={t("email")}
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={fieldError}
        />
        <PasswordInput
          id="register-password"
          label={t("password")}
          autoComplete="new-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          hint={t("passwordHint", { min: MIN_PASSWORD_LENGTH })}
        />
        <label className="flex min-h-11 cursor-pointer items-start gap-2 text-sm font-semibold text-ink-soft">
          <input
            id="register-adult-confirm"
            type="checkbox"
            checked={adultConfirmed}
            onChange={(event) => setAdultConfirmed(event.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-brand"
          />
          <span>
            {t("adultConfirm")}
            <span className="mt-0.5 block text-xs leading-5 text-muted">
              {t("adultConfirmHint")}
            </span>
          </span>
        </label>
        <Button type="submit" size="lg" className="w-full" disabled={busy !== null}>
          {busy === "email" ? t("creating") : t("createAccount")}
        </Button>
      </form>

      <OrDivider label={tc("or")} />

      <div className="space-y-3">
        <GoogleSignInButton label={t("google")} disabled={busy !== null} busy={busy === "google"} onClick={handleGoogle} />
        <p className="text-xs leading-5 text-muted">{t("googleHint")}</p>
      </div>

      <p className="text-center text-sm text-muted">
        {t("haveAccount")}{" "}
        <Link href="/login" className="font-bold text-brand-strong hover:underline">
          {t("signIn")}
        </Link>
      </p>
    </div>
  );
}
