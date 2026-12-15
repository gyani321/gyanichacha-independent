"use client";

import { Link } from "@/i18n/navigation";
import { buttonStyles } from "@/components/ui/button";
import { markContributorSignupIntent } from "@/services/accounts/account-service";

/**
 * Phase 5J.5: marks this signup as contributor-purpose so automatic
 * adult-student provisioning is suppressed (contributor approval requires
 * an unprovisioned account; see home-service).
 */
export function ContributorRegisterLink({ label }: { label: string }) {
  return (
    <Link
      href="/register"
      className={buttonStyles({ variant: "secondary", size: "lg" })}
      onClick={() => markContributorSignupIntent()}
    >
      {label}
    </Link>
  );
}
