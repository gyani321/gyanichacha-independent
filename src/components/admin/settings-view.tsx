"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { getAdminContext, type AdminContext } from "@/services/accounts/admin-service";
import { signOutCurrentUser } from "@/services/auth";
import { getEnvironmentBadgeKind, getFirebaseCapabilities } from "@/lib/firebase/capabilities";
import { getFirebaseEnvRecord } from "@/lib/firebase/config";
import { PageHeader, SectionTitle, LoadingSkeleton, ErrorState } from "./admin-ui";

/**
 * Administrative settings (Phase 5J.4): account + permissions (server-read),
 * verified environment/capability summary, language, sign-out. Deliberately
 * no fake toggles — role/permission changes stay Super-Admin server ops.
 */
export function SettingsView() {
  const t = useTranslations("auth.admin.settings");
  const ta = useTranslations("auth.admin");
  const router = useRouter();
  const [context, setContext] = useState<AdminContext | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const capabilities = getFirebaseCapabilities(getFirebaseEnvRecord());
  const badgeKind = getEnvironmentBadgeKind(capabilities);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      setContext(await getAdminContext());
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await getAdminContext();
        if (!cancelled) setContext(result);
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSignOut() {
    await signOutCurrentUser().catch(() => undefined);
    router.push("/");
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("intro")} />
      {loading ? (
        <LoadingSkeleton />
      ) : error || !context ? (
        <ErrorState message={t("loadError")} onRetry={() => void load()} />
      ) : (
        <>
          <section aria-labelledby="settings-account" className="space-y-3 rounded-2xl border border-border bg-surface p-4">
            <SectionTitle>{t("accountTitle")}</SectionTitle>
            <dl className="grid gap-2 text-sm sm:grid-cols-2">
              <div>
                <dt className="font-bold text-muted">{t("roleLabel")}</dt>
                <dd className="mt-0.5 font-semibold text-ink">{context.role}</dd>
              </div>
              <div>
                <dt className="font-bold text-muted">UID</dt>
                <dd className="mt-0.5 font-mono text-xs tabular-nums text-ink-soft">{context.uid}</dd>
              </div>
            </dl>
            <div>
              <p className="text-sm font-bold text-muted">{t("permissionsLabel")}</p>
              <ul className="mt-1.5 flex flex-wrap gap-1.5">
                {context.permissions.map((perm) => (
                  <li key={perm}>
                    <Badge variant="neutral">{perm}</Badge>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section aria-labelledby="settings-env" className="space-y-3 rounded-2xl border border-border bg-surface p-4">
            <SectionTitle>{t("environmentTitle")}</SectionTitle>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={badgeKind === "emulator" ? "warning" : "success"}>
                {ta(`environment.${badgeKind}` as never)}
              </Badge>
              <span className="text-xs tabular-nums text-muted">
                {capabilities.mode} · {capabilities.backendTransport}
              </span>
            </div>
            <p className="text-sm leading-6 text-muted">
              {capabilities.storage ? t("storageOn") : t("storageOff")}
            </p>
          </section>

          <section aria-labelledby="settings-lang" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-4">
            <div>
              <SectionTitle>{t("languageTitle")}</SectionTitle>
            </div>
            <LanguageSwitcher />
          </section>

          <section aria-labelledby="settings-signout" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-4">
            <div>
              <SectionTitle>{t("signOutTitle")}</SectionTitle>
              <p className="mt-1 text-sm text-muted">{t("signOutHint")}</p>
            </div>
            <Button type="button" variant="secondary" size="md" onClick={() => void handleSignOut()}>
              {ta("logout")}
            </Button>
          </section>
        </>
      )}
    </div>
  );
}
