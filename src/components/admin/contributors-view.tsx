"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AuthErrorAlert, AuthSuccessAlert } from "@/components/auth/auth-ui";
import {
  accountErrorCode,
  listContributorApplications,
  reviewContributorApplication,
  setContributorScopes,
  setContributorStatus,
  type ContributorApplication,
  type ContributorScope,
} from "@/services/cms/cms-service";
import { StatusBadge } from "@/components/cms/shared";

/**
 * Super-admin contributor management (Phase 5I). Approval requires explicit
 * scopes; suspension flips account status server-side (prompt enforcement).
 */

const selectClass =
  "min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm font-semibold text-ink";

export function AdminContributorsView() {
  const t = useTranslations("auth.cms.adminContributors");
  const tc = useTranslations("auth.cms.common");
  const [items, setItems] = useState<readonly ContributorApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [scopeDraft, setScopeDraft] = useState<Record<string, string>>({});
  const [reasonDraft, setReasonDraft] = useState<Record<string, string>>({});

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listContributorApplications(
        statusFilter ? { status: statusFilter } : {},
      );
      setItems(result.applications);
    } catch {
      setError(tc("loadError"));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, tc]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await listContributorApplications(
          statusFilter ? { status: statusFilter } : {},
        );
        if (!cancelled) {
          setItems(result.applications);
          setError(null);
        }
      } catch {
        if (!cancelled) setError(tc("loadError"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [statusFilter, tc]);

  async function act(fn: () => Promise<unknown>, done: string) {
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(done);
      await reload();
    } catch (caught) {
      setError(
        accountErrorCode(caught) === "failed-precondition" ? t("conflict") : tc("loadError"),
      );
    }
  }

  function parseScopes(raw: string): ContributorScope[] {
    return raw
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const [boardId, grade, subjectId] = part.split(":").map((s) => s.trim());
        return {
          boardId: boardId ?? "",
          grade: grade ? Number(grade) : null,
          subjectId: subjectId || null,
          curriculumId: null,
        };
      })
      .filter((s) => s.boardId.length > 0);
  }

  return (
    <div className="space-y-4">
      <AuthErrorAlert message={error} />
      <AuthSuccessAlert message={notice} />
      <label className="text-sm font-semibold text-ink-soft">
        {tc("status")}
        <select
          className={`${selectClass} mt-1 max-w-xs`}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">{tc("allStatuses")}</option>
          {["pending", "under_review", "approved", "rejected", "suspended"].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>

      {loading ? (
        <div
          aria-busy="true"
          role="status"
          className="h-36 animate-pulse rounded-2xl bg-surface-muted"
        />
      ) : items.length === 0 ? (
        <p className="text-sm text-muted">{t("empty")}</p>
      ) : (
        <ul className="space-y-3">
          {items.map((app) => (
            <li
              key={app.id}
              className="space-y-3 rounded-2xl border border-border bg-surface px-4 py-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-display text-base font-extrabold text-ink">
                    {app.displayName ?? app.uid}{" "}
                    <span className="text-sm font-semibold text-muted">· {app.email}</span>
                  </p>
                  <p className="text-xs text-muted">
                    {app.subjectsExpertise.join(", ")} · {t("classes")}:{" "}
                    {app.preferredClasses.join(", ")}
                  </p>
                </div>
                <StatusBadge status={app.status} />
              </div>
              <p className="whitespace-pre-wrap text-sm leading-6 text-ink-soft">{app.biography}</p>
              {app.scopes.length > 0 ? (
                <ul className="flex flex-wrap gap-1">
                  {app.scopes.map((scope, i) => (
                    <li key={i}>
                      <Badge variant="brand">
                        {scope.boardId}
                        {scope.grade ? ` · Class ${scope.grade}` : ""}
                        {scope.subjectId ? ` · ${scope.subjectId}` : ""}
                      </Badge>
                    </li>
                  ))}
                </ul>
              ) : null}
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  aria-label={t("scopes")}
                  placeholder={t("scopesHint")}
                  className="min-h-11 rounded-lg border border-border bg-surface px-3 text-sm text-ink"
                  value={scopeDraft[app.uid] ?? ""}
                  onChange={(e) => setScopeDraft((d) => ({ ...d, [app.uid]: e.target.value }))}
                />
                <input
                  aria-label={t("reason")}
                  placeholder={t("reason")}
                  className="min-h-11 rounded-lg border border-border bg-surface px-3 text-sm text-ink"
                  value={reasonDraft[app.uid] ?? ""}
                  onChange={(e) => setReasonDraft((d) => ({ ...d, [app.uid]: e.target.value }))}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    void act(
                      () =>
                        reviewContributorApplication({
                          uid: app.uid,
                          decision: "approve",
                          scopes: parseScopes(scopeDraft[app.uid] ?? ""),
                          reason: reasonDraft[app.uid] || undefined,
                        }),
                      t("approved"),
                    )
                  }
                >
                  {t("approve")}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    void act(
                      () =>
                        reviewContributorApplication({
                          uid: app.uid,
                          decision: "request_info",
                          reason: reasonDraft[app.uid] || undefined,
                        }),
                      t("requestedInfo"),
                    )
                  }
                >
                  {t("requestInfo")}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    void act(
                      () =>
                        reviewContributorApplication({
                          uid: app.uid,
                          decision: "reject",
                          reason: reasonDraft[app.uid] || undefined,
                        }),
                      t("rejected"),
                    )
                  }
                >
                  {t("reject")}
                </Button>
                {app.status === "approved" ? (
                  <>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        void act(
                          () =>
                            setContributorScopes(app.uid, parseScopes(scopeDraft[app.uid] ?? "")),
                          t("scopesUpdated"),
                        )
                      }
                    >
                      {t("updateScopes")}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        void act(
                          () =>
                            setContributorStatus(
                              app.uid,
                              "suspended",
                              reasonDraft[app.uid] || undefined,
                            ),
                          t("suspended"),
                        )
                      }
                    >
                      {t("suspend")}
                    </Button>
                  </>
                ) : null}
                {app.status === "suspended" ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      void act(() => setContributorStatus(app.uid, "approved"), t("reactivated"))
                    }
                  >
                    {t("reactivate")}
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
