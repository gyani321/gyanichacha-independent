import { Suspense } from "react";
import { AuthProvider } from "@/components/auth/auth-provider";
import { StudentShell } from "@/components/learning/student-shell";

/**
 * Authenticated student learning layout (Phase 6.3B): sidebar application
 * shell for dashboard/subjects/workspace/bookmarks/activity/profile.
 * Authorization is still enforced by every page's server callables —
 * this layout is presentation only.
 */
export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <Suspense fallback={<div className="platform-shell min-h-dvh bg-canvas" aria-hidden="true" />}>
        <StudentShell>{children}</StudentShell>
      </Suspense>
    </AuthProvider>
  );
}
