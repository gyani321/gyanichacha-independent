import type { MetadataRoute } from "next";
import { approved, languages, paths } from "@/config/indexing";
export default function sitemap(): MetadataRoute.Sitemap {
  return approved()
    ? paths.flatMap((p) =>
        (["en", "hi"] as const).map((l) => ({
          url: languages(p)[l],
          alternates: { languages: languages(p) },
        })),
      )
    : [];
}
