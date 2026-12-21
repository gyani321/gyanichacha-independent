import type { Metadata } from "next";
import { APP_URL, APP_NAME } from "./app";
export const paths = ["", "/premium", "/privacy", "/become-a-contributor"] as const;
type PublicPath = (typeof paths)[number];
export function approved(env: Partial<Record<string, string>> = process.env) {
  return (
    env.NEXT_PUBLIC_APP_ENV === "production" &&
    env.GYANICHACHA_PUBLIC_INDEXING === "approved" &&
    env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "false"
  );
}
export function languages(path: PublicPath) {
  return {
    en: APP_URL + "/en" + path,
    hi: APP_URL + "/hi" + path,
    "x-default": APP_URL + "/en" + path,
  };
}
export function publicMeta(
  locale: string,
  path: PublicPath,
  title: string,
  description: string,
): Metadata {
  const url = APP_URL + "/" + locale + path;
  const images = [APP_URL + "/assets/brand/academic-hero.webp"];
  return {
    title: { absolute: path ? title + " | " + APP_NAME : title },
    description,
    robots: { index: approved(), follow: approved() },
    alternates: { canonical: url, languages: languages(path) },
    openGraph: {
      type: "website",
      url,
      siteName: APP_NAME,
      locale: locale === "hi" ? "hi_IN" : "en_IN",
      title,
      description,
      images,
    },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
