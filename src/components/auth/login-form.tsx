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
  signInWithEmail,
  signInWithGoogle,
} from "@/services/auth";
import { signedInHomePathBounded } from "@/services/accounts/home-service";

export function LoginForm({ afterLoginPath }: { afterLoginPath?: string }) {
  const t = useTranslations("auth.login");
  const te = useTranslations("auth.errors");
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [eligibility, setEligibility] = useState<EligibilityChoice>(null);
  const [busy, setBusy] = useState<"email" | "google" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);

  function showError(category: string) {
    setError(te(category as never));
  }

  async function handleEmailSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setFieldError(null);
    if (!isPlausibleEmail(email)) {
      setFieldError(te("invalid-email"));
      return;
    }
    if (!password) {
      setFieldError(te("weak-password"));
      return;
    }
    setBusy("email");
    try {
      const user = await signInWithEmail(email, password, { remember });
      if (!user.emailVerified) {
        router.push("/verify-email");
      } else {
        // Centralized resolver: staff → admin landing, parent → /parent,
        // student → onboarding/dashboard, failures → /account error state.
        router.push(await signedInHomePathBounded(afterLoginPath));
      }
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
      if (!user.emailVerified) {
        router.push("/verify-email");
      } else {
        router.push(await signedInHomePathBounded(afterLoginPath));
      }
    } catch (caught) {
      const mapped = caught instanceof AuthServiceError ? caught : mapAuthError(caught);
      if (mapped.category !== "popup-closed") {
        showError(mapped.category);
      }
    } finally {
      setBusy(null);
    }
  }

  const googleDisabled =
    eligibility !== "adult-learner" && eligibility !== "parent" ? true : busy !== null;

  return (
    <div className="space-y-5">
      <DevEnvironmentNotice />
      <AuthErrorAlert message={error} />

      <form
        onSubmit={handleEmailSubmit}
        noValidate
        className="space-y-4"
        aria-busy={busy === "email"}
      >
        <AuthTextInput
          id="login-email"
          label={t("email")}
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={fieldError}
        />
        <PasswordInput
          id="login-password"
          label={t("password")}
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-ink-soft">
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
              className="size-4 accent-brand"
            />
            {t("rememberMe")}
          </label>
          <Link
            href="/forgot-password"
            className="inline-flex min-h-11 items-center text-sm font-bold text-brand-strong hover:underline"
          >
            {t("forgotPassword")}
          </Link>
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={busy !== null}>
          {busy === "email" ? t("signingIn") : t("signIn")}
        </Button>
      </form>

      <OrDivider label={t("or")} />

      <div className="space-y-3">
        <EligibilityGate value={eligibility} onChange={setEligibility} />
        <GoogleSignInButton
          label={t("google")}
          disabled={googleDisabled}
          busy={busy === "google"}
          onClick={handleGoogle}
        />
        <p className="text-xs leading-5 text-muted">{t("googleHint")}</p>
      </div>

      <p className="text-center text-sm text-muted">
        {t("noAccount")}{" "}
        <Link href="/register" className="font-bold text-brand-strong hover:underline">
          {t("createAccount")}
        </Link>
      </p>
    </div>
  );
}
