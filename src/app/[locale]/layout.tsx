import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, getMessages } from "next-intl/server";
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

  return {
    metadataBase: new URL(APP_URL),
    title: {
      default: t("title"),
      template: `%s | ${APP_NAME}`,
    },
    description: t("description"),
    applicationName: APP_NAME,
    icons: {
      icon: [{ url: "/assets/brand/favicon.ico", type: "image/x-icon" }],
      apple: [{ url: "/assets/brand/brand-icon.png", type: "image/png" }],
    },
    robots: {
      index: false,
      follow: false,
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
        <NextIntlClientProvider
          messages={Object.fromEntries(
            Object.entries(await getMessages({ locale })).filter(
              ([key]) => !["auth", "preview"].includes(key),
            ),
          )}
        >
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
