"use client";

import { ContributorNav } from "./contributor-nav";

/** Mobile contributor nav: horizontally scrollable pill row under the header. */
export function ContributorMobileNav() {
  return (
    <div className="border-t border-border">
      <ContributorNav variant="pills" />
    </div>
  );
}
