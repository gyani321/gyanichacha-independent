"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import {
  AuthErrorAlert,
  AuthTextInput,
  DevEnvironmentNotice,
  GoogleSignInButton,
  OrDivider,
  PasswordInput,
} from "./auth-ui";
import { EligibilityGate, type EligibilityChoice } from "./eligibility-gate";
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

export function RegisterForm() {
  const t = useTranslations("auth.register");
  const te = useTranslations("auth.errors");
  const tc = useTranslations("auth.common");
  const router = useRouter();

  const [eligibility, setEligibility] = useState<EligibilityChoice>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState<"email" | "google" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);

  const adultConfirmed = eligibility === "adult-learner" || eligibility === "parent";

  function showError(category: string) {
    setError(te(category as never));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setFieldError(null);
    if (!adultConfirmed) {
      setError(te("eligibility-required"));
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
    if (password !== confirmPassword) {
      setFieldError(te("password-mismatch"));
      return;
    }
    setBusy("email");
    try {
      await registerWithEmail(email, password, {
        remember,
        displayName: name || undefined,
      });
      if (eligibility === "adult-learner" || eligibility === "parent") {
        sessionStorage.setItem("gyani.accountIntent", eligibility);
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
    setBusy("google");
    try {
      const user = await signInWithGoogle({ remember });
      if (eligibility === "adult-learner" || eligibility === "parent") {
        sessionStorage.setItem("gyani.accountIntent", eligibility);
      }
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

      <EligibilityGate value={eligibility} onChange={setEligibility} />

      <form onSubmit={handleSubmit} noValidate aria-busy={busy === "email"}>
        <fieldset
          disabled={!adultConfirmed}
          aria-describedby={adultConfirmed ? undefined : "register-locked-hint"}
          className="space-y-4 disabled:opacity-60"
        >
          <legend className="sr-only">{t("formLegend")}</legend>
          {!adultConfirmed ? (
            <p id="register-locked-hint" className="text-xs leading-5 text-muted">
              {t("lockedHint")}
            </p>
          ) : null}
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
          <PasswordInput
            id="register-confirm"
            label={t("confirmPassword")}
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
          />
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-ink-soft">
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
              className="size-4 accent-brand"
            />
            {t("rememberMe")}
          </label>
          <Button type="submit" size="lg" className="w-full" disabled={busy !== null}>
            {busy === "email" ? t("creating") : t("createAccount")}
          </Button>
        </fieldset>
      </form>

      <OrDivider label={tc("or")} />

      <div className="space-y-3">
        <GoogleSignInButton
          label={t("google")}
          disabled={!adultConfirmed || busy !== null}
          busy={busy === "google"}
          onClick={handleGoogle}
        />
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
