"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { AuthErrorAlert, AuthSuccessAlert, AuthTextInput, DevEnvironmentNotice } from "./auth-ui";
import { isPlausibleEmail, mapAuthError, sendPasswordReset } from "@/services/auth";

export function ForgotForm() {
  const t = useTranslations("auth.forgot");
  const te = useTranslations("auth.errors");

  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setFieldError(null);
    if (!isPlausibleEmail(email)) {
      setFieldError(te("invalid-email"));
      return;
    }
    setBusy(true);
    try {
      // Service resolves generically for unknown addresses (anti-enumeration),
      // so this confirmation is safe to show unconditionally here.
      await sendPasswordReset(email);
      setSent(true);
    } catch (caught) {
      setError(te(mapAuthError(caught).category as never));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <DevEnvironmentNotice />
      <AuthErrorAlert message={error} />
      {sent ? (
        <AuthSuccessAlert message={t("sentBody")} />
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4" aria-busy={busy}>
          <AuthTextInput
            id="forgot-email"
            label={t("email")}
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={fieldError}
          />
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? t("sending") : t("sendReset")}
          </Button>
        </form>
      )}
      <p className="text-center text-sm text-muted">
        <Link href="/login" className="font-bold text-brand-strong hover:underline">
          {t("backToLogin")}
        </Link>
      </p>
    </div>
  );
}
