import type { MetadataRoute } from "next";
import { APP_URL } from "@/config";
import { routing } from "@/i18n/routing";

/**
 * Only real public entry points are listed. Future curriculum URLs will be
 * added when those routes exist; preview routes stay excluded.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return routing.locales.map((locale) => ({
    url: `${APP_URL}/${locale}`,
    lastModified: new Date("2026-12-10"),
    changeFrequency: "monthly" as const,
    priority: locale === routing.defaultLocale ? 1 : 0.9,
    alternates: {
      languages: Object.fromEntries(routing.locales.map((item) => [item, `${APP_URL}/${item}`])),
    },
  }));
}
