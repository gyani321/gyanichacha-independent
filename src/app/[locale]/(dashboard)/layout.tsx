/**
 * Dashboard previews live outside the public marketing layout. They render
 * their own theme-specific workspace and never touch authenticated routes.
 */
export default function DashboardPreviewLayout({ children }: { children: React.ReactNode }) {
  return <div className="platform-shell min-h-dvh bg-canvas text-ink">{children}</div>;
}
