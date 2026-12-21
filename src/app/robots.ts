import type { MetadataRoute } from "next";
import { APP_URL } from "@/config";
import { approved, paths } from "@/config/indexing";
export default function robots(): MetadataRoute.Robots {
  if (!approved()) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      disallow: "/",
      allow: ["en", "hi"].flatMap((l) => paths.map((p) => "/" + l + p + "$")),
    },
    sitemap: APP_URL + "/sitemap.xml",
  };
}
