"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { buttonStyles } from "@/components/ui/button";
import { useAuth } from "@/components/auth/auth-provider";
import { getContributorProfile } from "@/services/cms/cms-service";

/**
 * Workspace guard for contributor routes: only callables authorize data,
 * but the UI must not render upload controls to pending/suspended users.
 */
export function ContributorGuard({ children }: { children: ReactNode }) {
  const t = useTranslations("auth.cms.contributor");
  const router = useRouter();
  const { status } = useAuth();
  const [profileStatus, setProfileStatus] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
      return;
    }
    if (status !== "authenticated" && status !== "verification-required") return;
    let cancelled = false;
    (async () => {
      // Retry transient failures (e.g. functions-emulator cold loads in the
      // CMS browser regression): a failed profile fetch must not permanently
      // lock an approved contributor out of the studio.
      for (let attempt = 0; attempt < 4; attempt++) {
        try {
          const result = await getContributorProfile();
          if (!cancelled) setProfileStatus(result.profile?.status ?? null);
          return;
        } catch {
          if (cancelled) return;
          if (attempt === 3) {
            setProfileStatus(null);
            return;
          }
          await new Promise((resolve) => setTimeout(resolve, 2000 * (attempt + 1)));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [status, router]);

  if (status === "initializing" || profileStatus === undefined) {
    return (
      <div aria-busy="true" role="status" className="space-y-3">
        <p className="text-sm font-semibold text-muted">{t("loading")}</p>
        <div className="h-28 animate-pulse rounded-2xl bg-surface-muted" />
      </div>
    );
  }

  if (profileStatus !== "approved") {
    return (
      <section className="space-y-4 rounded-2xl border border-border bg-surface px-4 py-4">
        <h2 className="font-display text-lg font-extrabold text-ink">{t("studioLockedTitle")}</h2>
        <p className="text-sm leading-6 text-muted">{t("studioLockedBody")}</p>
        <div className="flex flex-wrap gap-2">
          <Link href="/contributor/application" className={buttonStyles({ size: "md" })}>
            {t("viewApplication")}
          </Link>
          <Link href="/account" className={buttonStyles({ variant: "secondary", size: "md" })}>
            {t("backToAccount")}
          </Link>
        </div>
      </section>
    );
  }

  return <>{children}</>;
}
