"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icons";
import { buttonStyles } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getFirebaseMode } from "@/lib/firebase/emulators";
import { getFirebaseEnvRecord } from "@/lib/firebase/config";

/** Safe, localized error alert. Rendered only when a message exists. */
export function AuthErrorAlert({ message }: { message: string | null }) {
  if (!message) {
    return null;
  }
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm font-semibold text-danger"
    >
      <Icon name="info" size={17} className="mt-0.5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

export function AuthSuccessAlert({ message }: { message: string | null }) {
  if (!message) {
    return null;
  }
  return (
    <div
      role="status"
      className="flex items-start gap-2 rounded-xl border border-success/30 bg-success-soft px-4 py-3 text-sm font-semibold text-success"
    >
      <Icon name="check" size={17} className="mt-0.5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

const INPUT_CLASSES =
  "min-h-12 w-full rounded-xl border border-border-strong bg-surface px-3.5 text-base text-ink placeholder:text-muted/70 aria-[invalid=true]:border-danger";

export function AuthTextInput({
  id,
  label,
  hint,
  error,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
  error?: string | null;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-bold text-ink">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          [hint ? `${id}-hint` : undefined, error ? `${id}-error` : undefined]
            .filter(Boolean)
            .join(" ") || undefined
        }
        className={INPUT_CLASSES}
        {...props}
      />
      {hint ? (
        <p id={`${id}-hint`} className="mt-1 text-xs leading-5 text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1 text-xs font-semibold text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function PasswordInput({
  id,
  label,
  hint,
  error,
  autoComplete,
  ...props
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label: string;
  hint?: string;
  error?: string | null;
}) {
  const t = useTranslations("auth.common");
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-bold text-ink">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          aria-invalid={error ? true : undefined}
          aria-describedby={
            [hint ? `${id}-hint` : undefined, error ? `${id}-error` : undefined]
              .filter(Boolean)
              .join(" ") || undefined
          }
          className={cn(INPUT_CLASSES, "pr-20")}
          {...props}
        />
        <button
          type="button"
          aria-pressed={visible}
          aria-label={visible ? t("hidePassword") : t("showPassword")}
          onClick={() => setVisible((value) => !value)}
          className={buttonStyles({
            variant: "ghost",
            size: "sm",
            className: "absolute right-1 top-1/2 -translate-y-1/2",
          })}
        >
          {visible ? t("hide") : t("show")}
        </button>
      </div>
      {hint ? (
        <p id={`${id}-hint`} className="mt-1 text-xs leading-5 text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1 text-xs font-semibold text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Google "G" mark (original simple multicolor path set). */
function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-5 shrink-0" aria-hidden="true" focusable="false">
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.9-.1-1.5-.3-2.2H12v4.3h6.5c-.1 1.1-.8 2.7-2.4 3.8l3.7 2.9c2.3-2.1 3.7-5.1 3.7-8.8z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.7-2.9c-1 .7-2.4 1.2-4.2 1.2-3.2 0-5.9-2.2-6.9-5.1L1.3 17.2C3.3 21.2 7.3 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.1 14.3c-.2-.7-.4-1.5-.4-2.3s.1-1.6.4-2.3L1.3 6.8C.5 8.4 0 10.1 0 12s.5 3.6 1.3 5.2l3.8-2.9z"
      />
      <path
        fill="#EA4335"
        d="M12 4.7c1.8 0 3 .8 3.7 1.4l3.3-3.2C17.9 1.1 15.2 0 12 0 7.3 0 3.3 2.8 1.3 6.8l3.8 2.9c1-2.9 3.7-5 6.9-5z"
      />
    </svg>
  );
}

export function GoogleSignInButton({
  label,
  disabled,
  busy,
  onClick,
}: {
  label: string;
  disabled?: boolean;
  busy?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled || busy}
      aria-disabled={disabled || busy || undefined}
      onClick={onClick}
      className={buttonStyles({ variant: "secondary", size: "lg", className: "w-full" })}
    >
      <GoogleMark />
      <span>{busy ? label : label}</span>
    </button>
  );
}

/**
 * Environment notice. In the emulator it identifies synthetic adult test
 * accounts; in cloud (Spark) modes it states that real Auth is used for
 * approved adult testers. `compact` renders a single muted line for
 * authenticated app pages (dashboard/profile, Phase 6.1) while preserving
 * the same honest staging information.
 */
export function DevEnvironmentNotice({ compact = false }: { compact?: boolean } = {}) {
  const t = useTranslations("auth.common");
  const mode = getFirebaseMode(getFirebaseEnvRecord());
  const text = mode === "emulator" ? t("devEmulatorNotice") : t("cloudSparkNotice");

  if (compact) {
    return (
      <p className="flex items-center gap-1.5 text-xs leading-5 text-muted">
        <Icon name="info" size={13} className="shrink-0" />
        <span>{text}</span>
      </p>
    );
  }

  return (
    <p className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning-soft/70 px-4 py-3 text-xs leading-5 text-warning">
      <Icon name="info" size={16} className="mt-0.5 shrink-0" />
      <span>{text}</span>
    </p>
  );
}

export function OrDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3" aria-hidden="true">
      <span className="h-px flex-1 bg-border" />
      <span className="text-xs font-bold uppercase tracking-wide text-muted">{label}</span>
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

export function AuthCardShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <section className="mx-auto w-full max-w-md rounded-[1.75rem] border border-border bg-surface p-6 shadow-raised sm:p-8">
      <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">{title}</h1>
      {subtitle ? <p className="mt-2 text-sm leading-6 text-muted">{subtitle}</p> : null}
      <div className="mt-6">{children}</div>
    </section>
  );
}
