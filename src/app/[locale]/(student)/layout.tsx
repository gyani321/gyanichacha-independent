import { getMessages } from "next-intl/server";
import { NextIntlClientProvider } from "next-intl";
import { Suspense } from "react";
import { AuthProvider } from "@/components/auth/auth-provider";
import { StudentShell } from "@/components/learning/student-shell";

/**
 * Authenticated student learning layout (Phase 6.3B): sidebar application
 * shell for dashboard/subjects/workspace/bookmarks/activity/profile.
 * Authorization is still enforced by every page's server callables —
 * this layout is presentation only.
 */
export default async function StudentLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const messages = await getMessages({ locale: (await params).locale });
  const auth = messages.auth as Record<string, Record<string, string>>;
  const selected = Object.fromEntries(
    Object.entries(auth).filter(([k]) => k !== "admin" && k !== "cms"),
  );
  const studentMessages = {
    ...messages,
    preview: {},
    auth: { ...selected, cms: { direct: auth.cms.direct, common: auth.cms.common } },
  };
  return (
    // Restore persisted auth only after the matching student header hydrates.
    // Otherwise the server initials can differ from the first client render.
    <Suspense fallback={<div className="platform-shell min-h-dvh bg-canvas" aria-hidden="true" />}>
      <NextIntlClientProvider messages={studentMessages}>
        <AuthProvider>
          <StudentShell>{children}</StudentShell>
        </AuthProvider>
      </NextIntlClientProvider>
    </Suspense>
  );
}
