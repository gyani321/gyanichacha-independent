import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { APP_NAME, APP_URL } from "@/config";
import { routing } from "@/i18n/routing";
import "../globals.css";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return { title: APP_NAME, robots: { index: false, follow: false } };
  }

  const t = await getTranslations({ locale, namespace: "meta" });
  const image = "/assets/brand/academic-hero.webp";

  return {
    metadataBase: new URL(APP_URL),
    title: {
      default: t("title"),
      template: `%s | ${APP_NAME}`,
    },
    description: t("description"),
    applicationName: APP_NAME,
    alternates: {
      canonical: `/${locale}`,
      languages: {
        en: "/en",
        hi: "/hi",
        "x-default": "/en",
      },
    },
    openGraph: {
      type: "website",
      siteName: APP_NAME,
      url: `/${locale}`,
      title: t("title"),
      description: t("description"),
      locale: locale === "hi" ? "hi_IN" : "en_IN",
      images: [{ url: image, width: 1644, height: 676, alt: t("ogAlt") }],
    },
    twitter: {
      card: "summary_large_image",
      title: t("title"),
      description: t("description"),
      images: [image],
    },
    icons: {
      icon: [{ url: "/assets/brand/favicon.ico", type: "image/x-icon" }],
      apple: [{ url: "/assets/brand/brand-icon.png", type: "image/png" }],
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  const t = await getTranslations({ locale, namespace: "common" });

  return (
    <html lang={locale} dir="ltr">
      <body className="min-h-dvh bg-canvas font-sans text-ink antialiased">
        <NextIntlClientProvider>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-on-brand"
          >
            {t("skipToContent")}
          </a>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
