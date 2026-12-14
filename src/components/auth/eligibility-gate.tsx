"use client";

import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { getFirebaseCapabilities } from "@/lib/firebase/capabilities";
import { getFirebaseEnvRecord } from "@/lib/firebase/config";

export type EligibilityChoice = "adult-learner" | "parent" | "minor" | null;

/**
 * Development-phase eligibility step.
 *
 * This is a self-declaration gate for synthetic adult test accounts only —
 * it is NOT verified proof of age and collects no children's personal
 * information. Minors use guardian-managed profiles created by a verified
 * parent in the parent dashboard (Phase 4B.3, synthetic verification in the
 * emulator build; real guardian verification is a launch requirement).
 * Client-side gating alone cannot stop direct Firebase Auth API sign-ups;
 * launch requires additional reviewed controls (see docs/AUTHENTICATION.md).
 */
export function EligibilityGate({
  value,
  onChange,
}: {
  value: EligibilityChoice;
  onChange: (value: "adult-learner" | "parent" | "minor") => void;
}) {
  const t = useTranslations("auth.eligibility");
  // Synthetic-verification copy is emulator language; cloud mode must never
  // present it (Phase 5J). Minor accounts are closed in cloud testing.
  const cloudMode = !getFirebaseCapabilities(getFirebaseEnvRecord()).syntheticGuardianVerification;

  const options = [
    {
      id: "adult-learner" as const,
      title: t("adultTitle"),
      body: cloudMode ? t("adultBodyCloud") : t("adultBody"),
      icon: "sparkles" as const,
    },
    {
      id: "parent" as const,
      title: t("parentTitle"),
      body: t("parentBody"),
      icon: "parents" as const,
    },
    { id: "minor" as const, title: t("minorTitle"), body: t("minorBody"), icon: "lock" as const },
  ];

  return (
    <fieldset>
      <legend className="text-sm font-bold text-ink">{t("title")}</legend>
      <p className="mt-1 text-xs leading-5 text-muted">{t("hint")}</p>
      <div className="mt-3 space-y-2">
        {options.map((option) => {
          const selected = value === option.id;
          return (
            <label
              key={option.id}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors",
                selected
                  ? "border-brand bg-brand-soft/60"
                  : "border-border bg-surface hover:border-border-strong",
              )}
            >
              <input
                type="radio"
                name="eligibility"
                value={option.id}
                checked={selected}
                onChange={() => onChange(option.id)}
                className="mt-1 size-4 shrink-0 accent-brand"
              />
              <span className="min-w-0">
                <span className="flex items-center gap-2 text-sm font-bold text-ink">
                  <Icon name={option.icon} size={17} className="shrink-0 text-brand-strong" />
                  {option.title}
                </span>
                <span className="mt-0.5 block text-xs leading-5 text-muted">{option.body}</span>
              </span>
            </label>
          );
        })}
      </div>

      {value === "minor" ? (
        <div
          role="status"
          className="mt-3 flex items-start gap-2 rounded-xl border border-border bg-surface-muted/70 px-4 py-3 text-xs leading-5 text-ink-soft"
        >
          <Icon name="lock" size={16} className="mt-0.5 shrink-0 text-brand-strong" />
          <span>
            <strong>{t("guardianTitle")}</strong> {cloudMode ? t("guardianBodyCloud") : t("guardianBody")}
          </span>
        </div>
      ) : null}
    </fieldset>
  );
}
