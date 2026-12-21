import { NextIntlClientProvider } from "next-intl";
import { AuthProvider } from "@/components/auth/auth-provider";
import { AdminShell } from "@/components/admin/admin-shell";

/**
 * Administrative area shell (Phase 5A). Authorization is enforced by the
 * server callables; AdminShell only renders guard states. There is no
 * public admin registration route.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <NextIntlClientProvider>
      <AuthProvider>
        <AdminShell>{children}</AdminShell>
      </AuthProvider>
    </NextIntlClientProvider>
  );
}
