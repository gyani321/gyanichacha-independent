"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { StatCard } from "@/components/ui/stat-card";
import { AuthErrorAlert } from "@/components/auth/auth-ui";
import {
  getAdminOverview,
  listAdminAuditLogs,
  listAdminUsers,
  type AdminAuditEntry,
  type AdminOverview,
  type AdminUserRow,
} from "@/services/accounts/admin-service";
import { getCmsOverview } from "@/services/cms/cms-service";
import { getFirebaseCapabilities, getEnvironmentBadgeKind } from "@/lib/firebase/capabilities";
import { getFirebaseEnvRecord } from "@/lib/firebase/config";

import { createLatestRequestGuard } from "./latest-request-guard";
import { AdminTable, adminTableCellClass, adminTableCellMutedClass } from "./admin-ui";

/**
 * Loads admin data exactly once per mount (F-01). The loader identity is
 * kept in a ref, so inline loaders recreated on every render can no longer
 * retrigger the effect in a refetch loop. `reload` re-runs explicitly
 * (retry / after mutations); stale responses never commit.
 */
export function useAdminLoader<T>(loader: () => Promise<T>) {
  const loaderRef = useRef(loader);
  const guardRef = useRef(createLatestRequestGuard());
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);

  // Keep the latest loader in a ref (updated in an effect, never during
  // render) so changing loader identity cannot retrigger loads.
  useEffect(() => {
    loaderRef.current = loader;
  });

  const reload = useCallback(async () => {
    const guard = guardRef.current;
    const requestId = guard.begin();
    setLoading(true);
    setError(false);
    try {
      const result = await loaderRef.current();
      if (guard.isCurrent(requestId)) {
        setData(result);
        setLoading(false);
      }
    } catch {
      if (guard.isCurrent(requestId)) {
        setError(true);
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const guard = guardRef.current;
    let cancelled = false;
    (async () => {
      const requestId = guard.begin();
      try {
        const result = await loaderRef.current();
        if (!cancelled && guard.isCurrent(requestId)) {
          setData(result);
          setError(false);
          setLoading(false);
        }
      } catch {
        if (!cancelled && guard.isCurrent(requestId)) {
          setError(true);
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
      guard.invalidate();
    };
  }, []);

  return { data, error, loading, reload };
}

export function AdminOverviewView() {
  const t = useTranslations("auth.admin.overview");
  const { data, error, reload } = useAdminLoader<AdminOverview>(() => getAdminOverview());
  const cms = useAdminLoader(() => getCmsOverview());

  if (error) {
    return (
      <div className="space-y-3">
        <AuthErrorAlert message={t("loadError")} />
        <Button type="button" variant="secondary" size="md" onClick={() => void reload()}>
          {t("retry")}
        </Button>
      </div>
    );
  }
  if (!data) {
    return (
      <div aria-busy="true" role="status" className="space-y-3">
        <p className="text-sm font-semibold text-muted">{t("loading")}</p>
        <div className="h-36 animate-pulse rounded-2xl bg-surface-muted" />
      </div>
    );
  }

  const cmsCounts = cms.data?.counts ?? null;
  const unpublishedCurricula = Math.max(0, data.counts.curricula - data.counts.publishedCurricula);
  const storageAvailable = getFirebaseCapabilities(getFirebaseEnvRecord()).storage;
  const topicsWithout = cmsCounts?.topicsWithoutContent ?? null;

  const actionCards = [
    {
      label: t("pendingReviews"),
      value: cmsCounts ? `${cmsCounts.pendingReviews ?? 0}` : "—",
      href: "/admin/review-publish?section=queue",
      icon: "clock" as const,
      tone: "accent" as const,
    },
    {
      label: t("cmsPendingApplications"),
      value: cmsCounts ? `${cmsCounts.pendingApplications ?? 0}` : "—",
      href: "/admin/contributors",
      icon: "badge" as const,
    },
    {
      label: t("cmsPublished"),
      value: cmsCounts ? `${cmsCounts.published ?? 0}` : "—",
      href: "/admin/review-publish?section=published",
      icon: "check" as const,
      tone: "success" as const,
    },
    {
      label: t("topicsWithoutContent"),
      value: topicsWithout === null ? t("topicsWithoutUnavailable") : `${topicsWithout}`,
      href: "/admin/curriculum-explorer",
      icon: "layers" as const,
    },
  ];

  const quickActions = [
    { label: t("createContent"), href: "/admin/content-studio" },
    { label: t("manageCurriculum"), href: "/admin/curriculum-explorer" },
    { label: t("reviewSubmissions"), href: "/admin/review-publish?section=queue" },
    { label: t("manageContributors"), href: "/admin/contributors" },
    { label: t("manageUsers"), href: "/admin/users-access" },
  ];

  return (
    <div className="space-y-6">
      <p className="flex items-center gap-2 rounded-md border border-warning/30 bg-warning-soft/70 px-3 py-2 text-xs leading-5 text-warning">
        {getEnvironmentBadgeKind(getFirebaseCapabilities(getFirebaseEnvRecord())) === "emulator"
          ? t("syntheticNotice")
          : t("cloudNotice")}
      </p>

      <section aria-labelledby="admin-quick-title" className="space-y-2">
        <h2 id="admin-quick-title" className="font-display text-base font-bold tracking-tight text-ink">
          {t("quickActions")}
        </h2>
        <div className="flex flex-wrap gap-2">
          {quickActions.map((action) => (
            <Link key={action.href} href={action.href} className={buttonStyles({ variant: "secondary", size: "sm" })}>
              {action.label}
            </Link>
          ))}
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {actionCards.map((card) => (
          <Link key={card.label} href={card.href} className="block rounded-lg focus-visible:outline-2 focus-visible:outline-brand">
            <StatCard label={card.label} value={card.value} icon={card.icon} tone={card.tone} />
          </Link>
        ))}
      </div>

      {unpublishedCurricula > 0 || !storageAvailable ? (
        <div className="space-y-2" role="status">
          {unpublishedCurricula > 0 ? (
            <p className="rounded-md border border-warning/30 bg-warning-soft/70 px-3 py-2 text-xs leading-5 font-semibold text-warning">
              {t("unpublishedAlert", { count: unpublishedCurricula })}
            </p>
          ) : null}
          {!storageAvailable ? (
            <p className="rounded-md border border-border bg-surface px-3 py-2 text-xs leading-5 text-muted">
              {t("storageOffAlert")}
            </p>
          ) : null}
        </div>
      ) : null}
      {cmsCounts ? (
        <p className="text-xs tabular-nums text-muted">
          {t("cmsChapters")}: {cmsCounts.chapters ?? 0} · {t("cmsTopics")}: {cmsCounts.topics ?? 0} ·{" "}
          {t("cmsApproved")}: {cmsCounts.approvedAwaitingPublication ?? 0}
        </p>
      ) : null}
      <section aria-labelledby="admin-recent-title">
        <h2 id="admin-recent-title" className="font-display text-base font-bold tracking-tight text-ink">
          {t("recentActivity")}
        </h2>
        {data.recentActivity.length === 0 ? (
          <p className="mt-2 text-sm text-muted">{t("noActivity")}</p>
        ) : (
          <ul className="mt-2 divide-y divide-border rounded-lg border border-border bg-surface shadow-card">
            {data.recentActivity.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
              >
                <span className="text-[13px] font-medium text-ink">{entry.action}</span>
                <span className="text-xs tabular-nums text-muted">
                  {entry.createdAt?.slice(0, 10) ?? "—"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

const ROLE_FILTERS = [
  "",
  "student",
  "parent",
  "teacher",
  "reviewer",
  "admin",
  "super-admin",
  "editor",
] as const;
const STATUS_FILTERS = ["", "active", "suspended", "deletion_pending", "deleted"] as const;

export function AdminUsersView() {
  const t = useTranslations("auth.admin.users");
  const [role, setRole] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [users, setUsers] = useState<readonly AdminUserRow[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(false);
      try {
        const page = await listAdminUsers({
          ...(role ? { role } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
          limit: 20,
        });
        if (!cancelled) {
          setUsers(page.users);
          setCursor(page.nextCursor);
        }
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [role, statusFilter, reloadKey]);

  async function loadMore() {
    if (!cursor) return;
    try {
      const page = await listAdminUsers({
        ...(role ? { role } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        limit: 20,
        cursor,
      });
      setUsers((current) => [...current, ...page.users]);
      setCursor(page.nextCursor);
    } catch {
      setError(true);
    }
  }

  return (
    <div className="space-y-4">
      <AuthErrorAlert message={error ? t("loadError") : null} />
      {error ? (
        <Button
          type="button"
          variant="secondary"
          size="md"
          onClick={() => setReloadKey((key) => key + 1)}
        >
          {t("retry")}
        </Button>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <label className="text-sm font-semibold text-ink-soft">
          {t("filterRole")}{" "}
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="ml-1 min-h-11 rounded-lg border border-border bg-surface px-2 text-sm font-bold text-ink"
          >
            {ROLE_FILTERS.map((value) => (
              <option key={value || "all"} value={value}>
                {value || t("allRoles")}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold text-ink-soft">
          {t("filterStatus")}{" "}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="ml-1 min-h-11 rounded-lg border border-border bg-surface px-2 text-sm font-bold text-ink"
          >
            {STATUS_FILTERS.map((value) => (
              <option key={value || "all"} value={value}>
                {value || t("allStatuses")}
              </option>
            ))}
          </select>
        </label>
      </div>

      {loading ? (
        <div
          aria-busy="true"
          role="status"
          className="h-40 animate-pulse rounded-2xl bg-surface-muted"
        />
      ) : users.length === 0 ? (
        <p className="text-sm text-muted">{t("empty")}</p>
      ) : (
        <>
          <AdminTable
            columns={[
              { key: "user", label: t("colUser") },
              { key: "role", label: t("filterRole") },
              { key: "status", label: t("filterStatus") },
              { key: "verified", label: t("verified") },
              { key: "created", label: t("colCreated") },
            ]}
          >
            {users.map((user) => (
              <tr key={user.uid} className="transition-colors hover:bg-surface-muted/50">
                <td className={adminTableCellClass}>
                  <span className="block max-w-56 truncate text-[13px] font-semibold text-ink">
                    {user.displayName ?? user.uid.slice(0, 12)}
                  </span>
                  <span className="block truncate text-xs tabular-nums text-muted">{user.uid}</span>
                </td>
                <td className={adminTableCellClass}>
                  {user.role ? <Badge variant="brand">{user.role}</Badge> : "—"}
                </td>
                <td className={adminTableCellClass}>
                  <Badge variant="neutral">{user.accountStatus ?? "—"}</Badge>
                </td>
                <td className={adminTableCellClass}>
                  <Badge variant={user.emailVerified ? "success" : "warning"}>
                    {user.emailVerified ? t("verified") : t("unverified")}
                  </Badge>
                </td>
                <td className={`${adminTableCellMutedClass} tabular-nums`}>
                  {user.createdAt?.slice(0, 10) ?? "—"}
                </td>
              </tr>
            ))}
          </AdminTable>
          {cursor ? (
            <Button type="button" variant="secondary" size="md" onClick={() => void loadMore()}>
              {t("loadMore")}
            </Button>
          ) : null}
        </>
      )}
    </div>
  );
}

export function AdminAuditView() {
  const t = useTranslations("auth.admin.audit");
  const [entries, setEntries] = useState<readonly AdminAuditEntry[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(false);
      try {
        const page = await listAdminAuditLogs({ limit: 20 });
        if (!cancelled) {
          setEntries(page.entries);
          setCursor(page.nextCursor);
        }
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  async function loadMore() {
    if (!cursor) return;
    try {
      const page = await listAdminAuditLogs({ limit: 20, cursor });
      setEntries((current) => [...current, ...page.entries]);
      setCursor(page.nextCursor);
    } catch {
      setError(true);
    }
  }

  if (loading) {
    return (
      <div aria-busy="true" role="status" className="space-y-3">
        <p className="text-sm font-semibold text-muted">{t("loading")}</p>
        <div className="h-40 animate-pulse rounded-2xl bg-surface-muted" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <AuthErrorAlert message={error ? t("loadError") : null} />
      {error ? (
        <Button
          type="button"
          variant="secondary"
          size="md"
          onClick={() => setReloadKey((key) => key + 1)}
        >
          {t("retry")}
        </Button>
      ) : null}
      {entries.length === 0 ? (
        <p className="text-sm text-muted">{t("empty")}</p>
      ) : (
        <>
          <AdminTable
            columns={[
              { key: "action", label: t("colAction") },
              { key: "actor", label: t("colActor") },
              { key: "source", label: t("colSource") },
              { key: "date", label: t("colDate") },
            ]}
          >
            {entries.map((entry) => (
              <tr key={entry.id} className="transition-colors hover:bg-surface-muted/50">
                <td className={adminTableCellClass}>
                  <span className="block max-w-72 truncate text-[13px] font-semibold text-ink">{entry.action}</span>
                </td>
                <td className={`${adminTableCellMutedClass} max-w-64 truncate text-xs tabular-nums`}>
                  {entry.actorUid ?? "—"} → {entry.subjectUid ?? "—"}
                </td>
                <td className={adminTableCellClass}>
                  <Badge variant="neutral">{entry.source ?? "—"}</Badge>
                </td>
                <td className={`${adminTableCellMutedClass} tabular-nums`}>
                  {entry.createdAt?.slice(0, 10) ?? "—"}
                </td>
              </tr>
            ))}
          </AdminTable>
          {cursor ? (
            <Button type="button" variant="secondary" size="md" onClick={() => void loadMore()}>
              {t("loadMore")}
            </Button>
          ) : null}
        </>
      )}
      <p className="text-xs leading-5 text-muted">{t("note")}</p>
    </div>
  );
}
