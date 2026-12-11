"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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

function useAdminLoader<T>(loader: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await loader();
        if (!cancelled) setData(result);
      } catch {
        if (!cancelled) setError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loader]);
  return { data, error };
}

export function AdminOverviewView() {
  const t = useTranslations("auth.admin.overview");
  const { data, error } = useAdminLoader<AdminOverview>(() => getAdminOverview());

  if (error) return <AuthErrorAlert message={t("loadError")} />;
  if (!data) {
    return (
      <div aria-busy="true" role="status" className="space-y-3">
        <p className="text-sm font-semibold text-muted">{t("loading")}</p>
        <div className="h-36 animate-pulse rounded-2xl bg-surface-muted" />
      </div>
    );
  }

  const cards = [
    { label: t("learners"), value: data.counts.learners, icon: "book" as const },
    { label: t("parents"), value: data.counts.parents, icon: "parents" as const },
    { label: t("administrators"), value: data.counts.administrators, icon: "badge" as const },
    { label: t("boards"), value: data.counts.boards, icon: "globe" as const },
    { label: t("curricula"), value: data.counts.curricula, icon: "layers" as const },
    {
      label: t("published"),
      value: data.counts.publishedCurricula,
      icon: "check" as const,
      tone: "success" as const,
    },
    {
      label: t("pendingReviews"),
      value: data.counts.pendingReviews,
      icon: "clock" as const,
      tone: "accent" as const,
    },
  ];

  return (
    <div className="space-y-6">
      <p className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning-soft/70 px-4 py-3 text-xs leading-5 text-warning">
        {t("syntheticNotice")}
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <StatCard
            key={card.label}
            label={card.label}
            value={`${card.value}`}
            icon={card.icon}
            tone={card.tone}
          />
        ))}
      </div>
      <section aria-labelledby="admin-recent-title">
        <h2 id="admin-recent-title" className="font-display text-lg font-extrabold text-ink">
          {t("recentActivity")}
        </h2>
        {data.recentActivity.length === 0 ? (
          <p className="mt-2 text-sm text-muted">{t("noActivity")}</p>
        ) : (
          <ul className="mt-3 divide-y divide-border rounded-2xl border border-border bg-surface">
            {data.recentActivity.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
              >
                <span className="text-sm font-semibold text-ink">{entry.action}</span>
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
  }, [role, statusFilter]);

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
          <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
            {users.map((user) => (
              <li key={user.uid} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-ink">
                    {user.displayName ?? user.uid.slice(0, 12)}
                  </span>
                  <span className="block text-xs tabular-nums text-muted">
                    {user.uid} · {user.createdAt?.slice(0, 10) ?? "—"}
                  </span>
                </span>
                {user.role ? <Badge variant="brand">{user.role}</Badge> : null}
                <Badge variant="neutral">{user.accountStatus ?? "—"}</Badge>
                <Badge variant={user.emailVerified ? "success" : "warning"}>
                  {user.emailVerified ? t("verified") : t("unverified")}
                </Badge>
              </li>
            ))}
          </ul>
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

  useEffect(() => {
    let cancelled = false;
    (async () => {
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
  }, []);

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
      {entries.length === 0 ? (
        <p className="text-sm text-muted">{t("empty")}</p>
      ) : (
        <>
          <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
            {entries.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-ink">{entry.action}</span>
                  <span className="block text-xs tabular-nums text-muted">
                    {entry.actorUid ?? "—"} → {entry.subjectUid ?? "—"}
                  </span>
                </span>
                <Badge variant="neutral">{entry.source ?? "—"}</Badge>
                <span className="text-xs tabular-nums text-muted">
                  {entry.createdAt?.slice(0, 10) ?? "—"}
                </span>
              </li>
            ))}
          </ul>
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
