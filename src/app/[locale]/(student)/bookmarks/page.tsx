import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { BookmarksView } from "@/components/learning/bookmarks-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.pages" });
  return { title: t("bookmarksPageTitle"), robots: { index: false, follow: false } };
}

export default function Page() {
  return (
    <Suspense
      fallback={
        <div aria-busy="true" className="h-40 animate-pulse rounded-2xl bg-surface-muted" />
      }
    >
      <BookmarksView />
    </Suspense>
  );
}
