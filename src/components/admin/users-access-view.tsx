"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AuthErrorAlert, AuthSuccessAlert } from "@/components/auth/auth-ui";
import { PageHeader, EmptyState, FilterLabel, adminSelectClass, ConfirmInline } from "./admin-ui";
import { AdminUsersView } from "./admin-views";
import {
  getAdminContext,
  grantCloudTester,
  listCloudTesters,
  revokeCloudTester,
  type CloudTesterRow,
} from "@/services/accounts/admin-service";
import { cn } from "@/lib/utils";

/**
 * Users & Access (Phase 5J.4): registered (provisioned) users plus cloud
 * staging tester administration. Tester grant/extend/revoke is
 * Super-Admin-only server-side (`admin.bootstrap`), requires a verified,
 * enabled identity and an explicit adult confirmation — email verification
 * alone never establishes age. Membership grants no role by itself.
 */
export function UsersAccessView() {
  const t = useTranslations("auth.admin.usersAccess");
  const [tab, setTab] = useState<"users" | "testers">("users");
  const [isSuper, setIsSuper] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const ctx = await getAdminContext();
        if (!cancelled) setIsSuper(ctx.permissions.includes("admin.bootstrap"));
      } catch {
        // server enforces; tab stays hidden for non-super-admins
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-5">
      <PageHeader title={t("title")} description={t("intro")} />
      <div className="flex flex-wrap gap-2" role="tablist" aria-label={t("title")}>
        {(
          [
            ["users", t("tabUsers")],
            ...(isSuper ? [["testers", t("tabTesters")] as const] : []),
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              "min-h-10 rounded-full border px-4 text-sm font-bold",
              tab === id
                ? "border-brand bg-brand text-on-brand"
                : "border-border bg-surface text-ink hover:bg-surface-muted",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "users" ? <AdminUsersView /> : <CloudTestersPanel />}
    </div>
  );
}

function CloudTestersPanel() {
  const t = useTranslations("auth.admin.usersAccess");
  const tc = useTranslations("auth.cms.common");
  const [rows, setRows] = useState<readonly CloudTesterRow[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [grantFor, setGrantFor] = useState<string | null>(null);
  const [days, setDays] = useState("30");
  const [adult, setAdult] = useState<Record<string, boolean>>({});
  const [revoking, setRevoking] = useState<string | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listCloudTesters();
      setRows(result.testers);
      setTruncated(result.truncated);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "";
      setError(message && message.length < 240 && !message.startsWith("FirebaseError") ? message : t("loadError"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await listCloudTesters();
        if (!cancelled) {
          setRows(result.testers);
          setTruncated(result.truncated);
        }
      } catch (caught) {
        if (!cancelled) {
          const message = caught instanceof Error ? caught.message : "";
          setError(message && message.length < 240 && !message.startsWith("FirebaseError") ? message : t("loadError"));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [t]);

  async function grant(uid: string) {
    setBusyUid(uid);
    setError(null);
    setNotice(null);
    try {
      const result = await grantCloudTester({ uid, days: Number(days) || 30, adultConfirmed: true });
      setNotice(t("grantedUntil", { date: result.expiresAt.slice(0, 10) }));
      setGrantFor(null);
      setAdult((prev) => ({ ...prev, [uid]: false }));
      await load();
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "";
      setError(message && message.length < 240 && !message.startsWith("FirebaseError") ? message : t("actionError"));
    } finally {
      setBusyUid(null);
    }
  }

  async function revoke(uid: string) {
    setBusyUid(uid);
    setError(null);
    setNotice(null);
    try {
      await revokeCloudTester(uid);
      setNotice(t("revoked"));
      setRevoking(null);
      await load();
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "";
      setError(message && message.length < 240 && !message.startsWith("FirebaseError") ? message : t("actionError"));
    } finally {
      setBusyUid(null);
    }
  }

  return (
    <div className="space-y-4">
      <AuthErrorAlert message={error} />
      {error ? (
        <Button type="button" variant="secondary" size="sm" onClick={() => void load()}>
          {tc("retry")}
        </Button>
      ) : null}
      <AuthSuccessAlert message={notice} />
      <p className="text-sm leading-6 text-muted">{t("testerIntro")}</p>
      {truncated ? (
        <p role="status" className="rounded-xl bg-warning-soft px-3 py-2 text-xs font-semibold text-warning">
          {t("truncatedNote")}
        </p>
      ) : null}
      {loading ? (
        <div aria-busy="true" className="h-36 animate-pulse rounded-2xl bg-surface-muted" />
      ) : rows.length === 0 ? (
        <EmptyState title={t("empty")} />
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
          {rows.map((row) => {
            const membership = row.membership;
            const canGrant = row.emailVerified && !row.disabled;
            return (
              <li key={row.uid} className="space-y-2 px-4 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-ink">{row.email ?? row.uid}</span>
                    <span className="block text-xs tabular-nums text-muted">
                      {row.provisioned
                        ? `${row.role ?? "—"} · ${row.accountStatus ?? "—"}`
                        : t("notProvisioned")}
                      {membership
                        ? ` · ${membership.status ?? "—"}${membership.expiresAt ? ` · ${t("expires")} ${membership.expiresAt.slice(0, 10)}` : ""}`
                        : ""}
                    </span>
                  </span>
                  <Badge variant={row.emailVerified ? "success" : "warning"}>
                    {row.emailVerified ? t("verified") : t("unverified")}
                  </Badge>
                  {row.disabled ? <Badge variant="danger">{t("disabled")}</Badge> : null}
                  {membership?.activeNow ? <Badge variant="success">{t("testerActive")}</Badge> : null}
                  {membership && !membership.activeNow ? <Badge variant="neutral">{t("testerInactive")}</Badge> : null}
                  <span className="flex flex-wrap gap-1">
                    {canGrant ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={busyUid === row.uid}
                        onClick={() => { setGrantFor(grantFor === row.uid ? null : row.uid); setRevoking(null); }}
                      >
                        {membership?.activeNow ? t("extend") : t("grant")}
                      </Button>
                    ) : null}
                    {membership?.status === "active" ? (
                      revoking === row.uid ? (
                        <ConfirmInline
                          prompt={t("confirmRevoke")}
                          confirmLabel={t("revoke")}
                          busy={busyUid === row.uid}
                          onConfirm={() => void revoke(row.uid)}
                          onCancel={() => setRevoking(null)}
                        />
                      ) : (
                        <Button type="button" variant="ghost" size="sm" disabled={busyUid === row.uid} onClick={() => setRevoking(row.uid)}>
                          {t("revoke")}
                        </Button>
                      )
                    ) : null}
                  </span>
                </div>
                {grantFor === row.uid ? (
                  <form
                    className="space-y-3 rounded-xl border border-border bg-surface-muted/50 p-3"
                    onSubmit={(e) => { e.preventDefault(); void grant(row.uid); }}
                  >
                    <FilterLabel label={t("daysLabel")}>
                      <select className={cn(adminSelectClass, "max-w-xs")} value={days} onChange={(e) => setDays(e.target.value)}>
                        <option value="30">30</option>
                        <option value="90">90</option>
                        <option value="180">180</option>
                        <option value="365">365</option>
                      </select>
                    </FilterLabel>
                    <label className="flex min-h-11 cursor-pointer items-start gap-2 text-sm font-semibold text-ink">
                      <input
                        type="checkbox"
                        className="mt-0.5 size-4 accent-brand"
                        checked={adult[row.uid] === true}
                        onChange={(e) => setAdult((prev) => ({ ...prev, [row.uid]: e.target.checked }))}
                      />
                      <span>{t("adultConfirm")}</span>
                    </label>
                    <div className="flex gap-2">
                      <Button type="submit" size="sm" disabled={busyUid === row.uid || adult[row.uid] !== true}>
                        {busyUid === row.uid ? t("working") : membership ? t("extend") : t("grant")}
                      </Button>
                      <Button type="button" variant="ghost" size="sm" onClick={() => setGrantFor(null)}>
                        {t("cancel")}
                      </Button>
                    </div>
                  </form>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
