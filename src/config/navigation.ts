import type { LearningThemeId } from "@/types";

export interface PrimaryNavItem {
  readonly labelKey: "home" | "classes" | "howItWorks" | "features" | "parents" | "premium";
  readonly href: string;
}

/** Public header navigation. Anchors target implemented homepage sections. */
export const PRIMARY_NAV: readonly PrimaryNavItem[] = [
  { labelKey: "home", href: "/" },
  { labelKey: "classes", href: "/#classes" },
  { labelKey: "howItWorks", href: "/#how-it-works" },
  { labelKey: "features", href: "/#features" },
  { labelKey: "parents", href: "/#parents" },
  { labelKey: "premium", href: "/#premium" },
];

export interface FooterLink {
  readonly labelKey: string;
  readonly href: string;
}

export interface FooterGroup {
  readonly titleKey:
    "platformTitle" | "learningTitle" | "parentsTitle" | "companyTitle" | "supportTitle";
  readonly links: readonly FooterLink[];
  /** Items that are honestly marked as not yet available, rendered as text. */
  readonly pendingKeys?: readonly string[];
}

export const FOOTER_GROUPS: readonly FooterGroup[] = [
  {
    titleKey: "platformTitle",
    links: [
      { labelKey: "home", href: "/" },
      { labelKey: "classes", href: "/#classes" },
      { labelKey: "features", href: "/#features" },
      { labelKey: "premium", href: "/#premium" },
    ],
  },
  {
    titleKey: "learningTitle",
    links: [
      { labelKey: "howItWorks", href: "/#how-it-works" },
      { labelKey: "previews", href: "/preview" },
      { labelKey: "boards", href: "/#boards" },
      { labelKey: "rewards", href: "/#earn" },
    ],
  },
  {
    titleKey: "parentsTitle",
    links: [
      { labelKey: "parents", href: "/#parents" },
      { labelKey: "faq", href: "/#faq" },
      { labelKey: "privacyConsent", href: "/#parents" },
    ],
  },
  {
    titleKey: "companyTitle",
    links: [
      { labelKey: "approach", href: "/#how-it-works" },
      { labelKey: "design", href: "/#age-adaptive" },
    ],
    pendingKeys: ["accessibility"],
  },
  {
    titleKey: "supportTitle",
    links: [],
    pendingKeys: ["help", "report"],
  },
];

/** Class preview groups used by the landing page and preview index. */
export const THEME_ORDER: readonly LearningThemeId[] = [
  "little-explorers",
  "young-explorers",
  "knowledge-champions",
  "future-achievers",
];
