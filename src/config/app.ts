/**
 * Application-wide identity and lifecycle configuration.
 *
 * The provisional brand palette and artwork live in `src/styles/tokens.css`
 * and `public/assets/brand`. They require product-owner approval before launch.
 */

export const APP_NAME = "GyaniChacha";
export const APP_DOMAIN = "gyanichacha.com";
export const APP_URL = "https://gyanichacha.com";
export const APP_TAGLINE = "Har Class Ka Smart Learning Partner";
export const APP_DESCRIPTION =
  "An age-adaptive, multilingual learning companion for Indian students from Class 1 to Class 12.";
export const APP_STATUS = "development" as const;
export const APP_PHASE = "Phase 3 · Brand and frontend preview";
/**
 * Explicit copyright year. Reading the clock during prerender is unstable under
 * Next.js Cache Components, so this is intentionally a configuration value.
 */
export const APP_COPYRIGHT_YEAR = 2026;

export const siteConfig = {
  name: APP_NAME,
  domain: APP_DOMAIN,
  url: APP_URL,
  tagline: APP_TAGLINE,
  description: APP_DESCRIPTION,
  status: APP_STATUS,
  phase: APP_PHASE,
  copyrightYear: APP_COPYRIGHT_YEAR,
} as const;
