import type { LearningThemeId } from "@/types";

export interface PrimaryNavItem {
  readonly labelKey: "home" | "classes" | "howItWorks" | "features" | "parents";
  readonly href: string;
}

/** Public header navigation. Anchors target implemented homepage sections. */
export const PRIMARY_NAV: readonly PrimaryNavItem[] = [
  { labelKey: "home", href: "/" },
  { labelKey: "classes", href: "/#classes" },
  { labelKey: "howItWorks", href: "/#how-it-works" },
  { labelKey: "features", href: "/#features" },
  { labelKey: "parents", href: "/#parents" },
];

export interface FooterLink {
  readonly labelKey: string;
  readonly href: string;
}

export interface FooterGroup {
  readonly titleKey:
    "platformTitle" | "learningTitle" | "parentsTitle" | "companyTitle" | "supportTitle";
  readonly links: readonly FooterLink[];
}

export const FOOTER_GROUPS: readonly FooterGroup[] = [
  {
    titleKey: "platformTitle",
    links: [
      { labelKey: "home", href: "/" },
      { labelKey: "classes", href: "/#classes" },
      { labelKey: "features", href: "/#features" },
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
      { labelKey: "privacyConsent", href: "/#consent" },
    ],
  },
  {
    titleKey: "companyTitle",
    links: [
      { labelKey: "approach", href: "/#how-it-works" },
      { labelKey: "contribute", href: "/become-a-contributor" },
    ],
  },
  {
    titleKey: "supportTitle",
    links: [
      { labelKey: "faq", href: "/#faq" },
      { labelKey: "recovery", href: "/forgot-password" },
    ],
  },
];

/** Class preview groups used by the landing page and preview index. */
export const THEME_ORDER: readonly LearningThemeId[] = [
  "little-explorers",
  "young-explorers",
  "knowledge-champions",
  "future-achievers",
];
