import type { MetadataRoute } from "next";
import { APP_URL } from "@/config";

/**
 * Preview and diagnostics routes are excluded from crawling because they show
 * synthetic demonstration data, not real curriculum.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/preview", "/preview/", "/*/preview", "/*/preview/", "/dev", "/*/dev", "/api"],
      },
    ],
    sitemap: `${APP_URL}/sitemap.xml`,
    host: APP_URL,
  };
}
