"use client";

import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icons";
import { Badge } from "@/components/ui/badge";

/**
 * Restricted cloud account hub (Phase 5J Spark).
 *
 * Shown when real Firebase Auth is available but no trusted backend
 * (Cloud Functions) is deployed. It displays only the signed-in user's own
 * Auth profile fields — never inferred roles, permissions or provisioned
 * account state. Logout remains in the surrounding account view.
 */
export interface CloudAccountHubProps {
  readonly email: string | null;
  readonly displayName: string | null;
  readonly emailVerified: boolean;
  readonly providers: readonly string[];
  readonly environmentLabel: string;
}

export function CloudAccountHub({
  email,
  displayName,
  emailVerified,
  providers,
  environmentLabel,
}: CloudAccountHubProps) {
  const t = useTranslations("auth.account");

  return (
    <section
      aria-labelledby="cloud-hub-heading"
      className="rounded-2xl border border-border bg-surface px-4 py-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="cloud-hub-heading"
          className="flex items-center gap-2 font-display text-base font-extrabold text-ink"
        >
          <Icon name="lock" size={18} className="text-brand-strong" />
          {t("cloudTitle")}
        </h2>
        <Badge variant="warning">{t("cloudBackendRequiresBlaze")}</Badge>
      </div>
      <p className="mt-1.5 text-sm leading-6 text-muted">{t("cloudBody")}</p>

      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs font-bold uppercase tracking-wide text-muted">{t("email")}</dt>
          <dd className="mt-0.5 font-semibold text-ink">{email ?? t("notSet")}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold uppercase tracking-wide text-muted">
            {t("displayName")}
          </dt>
          <dd className="mt-0.5 font-semibold text-ink">{displayName ?? t("notSet")}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold uppercase tracking-wide text-muted">{t("provider")}</dt>
          <dd className="mt-0.5 font-semibold text-ink">{providers.join(", ") || t("notSet")}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold uppercase tracking-wide text-muted">
            {t("cloudEnvironment")}
          </dt>
          <dd className="mt-0.5 font-semibold text-ink">{environmentLabel}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold uppercase tracking-wide text-muted">
            {t("emailStatus")}
          </dt>
          <dd className="mt-0.5">
            <Badge variant={emailVerified ? "success" : "warning"}>
              {emailVerified ? t("verified") : t("notVerified")}
            </Badge>
          </dd>
        </div>
        <div>
          <dt className="text-xs font-bold uppercase tracking-wide text-muted">
            {t("cloudBackendStatus")}
          </dt>
          <dd className="mt-0.5 font-semibold text-ink">{t("cloudBackendUnavailable")}</dd>
        </div>
      </dl>

      <h3 className="mt-4 text-sm font-extrabold text-ink">{t("cloudFeaturesTitle")}</h3>
      <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm leading-6 text-muted">
        <li>{t("cloudFeatureAuth")}</li>
        <li>{t("cloudFeatureFirestore")}</li>
        <li>{t("cloudFeatureFunctions")}</li>
        <li>{t("cloudFeatureStorage")}</li>
      </ul>
    </section>
  );
}
