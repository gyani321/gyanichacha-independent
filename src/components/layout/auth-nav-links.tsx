"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { useAuth } from "@/components/auth/auth-provider";
import { cn } from "@/lib/utils";

/**
 * Header sign-in/account links. While the auth state is initializing the
 * unauthenticated defaults render (no content flash of protected UI), then
 * the links swap to the account destination once a session is known.
 * This is navigation UX only — never an authorization decision.
 */
export function AuthNavLinks({ className }: { className?: string }) {
  const t = useTranslations("nav");
  const { status } = useAuth();
  const signedIn = status === "authenticated" || status === "verification-required";

  return (
    <div className={cn("items-center gap-2", className)} aria-busy={status === "initializing"}>
      {signedIn ? (
        <Link href="/account" className={buttonStyles({ variant: "primary", size: "sm" })}>
          {t("account")}
          <Icon name="arrow-right" size={16} />
        </Link>
      ) : (
        <>
          <Link href="/login" className={buttonStyles({ variant: "ghost", size: "sm" })}>
            {t("signIn")}
          </Link>
          <Link href="/register" className={buttonStyles({ variant: "primary", size: "sm" })}>
            {t("startLearning")}
            <Icon name="arrow-right" size={16} />
          </Link>
        </>
      )}
    </div>
  );
}
