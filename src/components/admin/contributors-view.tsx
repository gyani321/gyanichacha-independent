"use client";

import {callBackend} from "@/lib/firebase/callable-transport";
import {getContributorProfile} from "@/services/cms/cms-service";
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
import { collectPages } from "@/components/admin/curriculum-explorer-utils";
import { listBoards, listSubjects, type BoardRecord, type SubjectRecord } from "@/services/accounts/curriculum-service";
import { adminInputClass, adminSelectClass } from "./admin-ui";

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
  const [scopeDraft, setScopeDraft] = useState<Record<string, ContributorScope[]>>({});
  const [picker, setPicker] = useState<Record<string, { boardId: string; grade: string; subjectId: string }>>({});
  const [boards, setBoards] = useState<readonly BoardRecord[]>([]);
  const [subjects, setSubjects] = useState<readonly SubjectRecord[]>([]);
  const [reasonDraft, setReasonDraft] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [boardRows, subjectRows] = await Promise.all([
          collectPages((c) => listBoards({ limit: 50, ...(c ? { cursor: c } : {}) }).then((r) => ({ items: r.boards, nextCursor: r.nextCursor }))),
          collectPages((c) => listSubjects({ limit: 50, ...(c ? { cursor: c } : {}) }).then((r) => ({ items: r.subjects, nextCursor: r.nextCursor }))),
        ]);
        if (!cancelled) {
          setBoards(boardRows.filter((b) => b.status !== "archived"));
          setSubjects(subjectRows.filter((s) => s.status !== "archived"));
        }
      } catch {
        // Picker degrades to existing scope chips only.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function scopesFor(app: ContributorApplication): ContributorScope[] {
    return scopeDraft[app.uid] ?? [...app.scopes];
  }

  function addScope(app: ContributorApplication) {
    const draft = picker[app.uid] ?? { boardId: "", grade: "", subjectId: "" };
    if (!draft.boardId) return;
    const scope: ContributorScope = {
      boardId: draft.boardId,
      grade: draft.grade ? Number(draft.grade) : null,
      subjectId: draft.subjectId || null,
      curriculumId: null,
    };
    setScopeDraft((prev) => {
      const current = prev[app.uid] ?? [...app.scopes];
      const exists = current.some(
        (s) => s.boardId === scope.boardId && s.grade === scope.grade && s.subjectId === scope.subjectId,
      );
      return { ...prev, [app.uid]: exists ? current : [...current, scope] };
    });
  }

  function removeScope(app: ContributorApplication, index: number) {
    setScopeDraft((prev) => ({
      ...prev,
      [app.uid]: scopesFor(app).filter((_, i) => i !== index),
    }));
  }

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
              className="space-y-2 rounded-lg border border-border bg-surface px-3 py-3 shadow-card"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-display text-sm font-bold text-ink">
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
              <div className="space-y-2 rounded-xl border border-border p-3">
                <p className="text-sm font-bold text-ink">{t("scopes")}</p>
                {scopesFor(app).length > 0 ? (
                  <ul className="flex flex-wrap gap-1.5">
                    {scopesFor(app).map((scope, i) => (
                      <li key={i}>
                        <Badge variant="brand">
                          {boards.find((b) => b.id === scope.boardId)?.shortName ?? scope.boardId}
                          {scope.grade ? ` · Class ${scope.grade}` : ""}
                          {scope.subjectId ? ` · ${subjects.find((s) => s.id === scope.subjectId)?.nameEn ?? scope.subjectId}` : ""}
                          <button
                            type="button"
                            aria-label={t("removeScope")}
                            className="ml-1 font-extrabold"
                            onClick={() => removeScope(app, i)}
                          >
                            ×
                          </button>
                        </Badge>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-warning">{t("scopeRequired")}</p>
                )}
                <div className="grid gap-2 sm:grid-cols-4">
                  <label className="block text-xs font-bold text-ink-soft">
                    {t("scopeBoard")}
                    <select
                      className={`${adminSelectClass} mt-1`}
                      value={picker[app.uid]?.boardId ?? ""}
                      onChange={(e) => setPicker((p) => ({ ...p, [app.uid]: { boardId: e.target.value, grade: p[app.uid]?.grade ?? "", subjectId: p[app.uid]?.subjectId ?? "" } }))}
                    >
                      <option value="">{t("scopeBoard")}…</option>
                      {boards.map((b) => (
                        <option key={b.id} value={b.id}>{b.shortName ?? b.nameEn ?? b.id}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs font-bold text-ink-soft">
                    {t("scopeGrade")}
                    <select
                      className={`${adminSelectClass} mt-1`}
                      value={picker[app.uid]?.grade ?? ""}
                      onChange={(e) => setPicker((p) => ({ ...p, [app.uid]: { boardId: p[app.uid]?.boardId ?? "", grade: e.target.value, subjectId: p[app.uid]?.subjectId ?? "" } }))}
                    >
                      <option value="">{t("scopeGrade")}</option>
                      {Array.from({ length: 12 }, (_, i) => i + 1).map((g) => (
                        <option key={g} value={g}>Class {g}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs font-bold text-ink-soft">
                    {t("scopeSubject")}
                    <select
                      className={`${adminSelectClass} mt-1`}
                      value={picker[app.uid]?.subjectId ?? ""}
                      onChange={(e) => setPicker((p) => ({ ...p, [app.uid]: { boardId: p[app.uid]?.boardId ?? "", grade: p[app.uid]?.grade ?? "", subjectId: e.target.value } }))}
                    >
                      <option value="">{t("scopeSubject")}</option>
                      {subjects.map((s) => (
                        <option key={s.id} value={s.id}>{s.nameEn ?? s.id}</option>
                      ))}
                    </select>
                  </label>
                  <div className="flex items-end">
                    <Button type="button" variant="secondary" size="sm" disabled={!(picker[app.uid]?.boardId)} onClick={() => addScope(app)}>
                      {t("addScope")}
                    </Button>
                  </div>
                </div>
                <input
                  aria-label={t("reason")}
                  placeholder={t("reason")}
                  className={`${adminInputClass} w-full`}
                  value={reasonDraft[app.uid] ?? ""}
                  onChange={(e) => setReasonDraft((d) => ({ ...d, [app.uid]: e.target.value }))}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={scopesFor(app).length === 0}
                  onClick={() =>
                    void act(
                      () =>
                        reviewContributorApplication({
                          uid: app.uid,
                          decision: "approve",
                          scopes: scopesFor(app),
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
                    <PublishingGrant uid={app.uid}/>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        void act(
                          () => setContributorScopes(app.uid, scopesFor(app)),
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

function PublishingGrant({uid}:{uid:string}){
 const t=useTranslations("auth.cms.direct"),c=useTranslations("auth.cms.common");
 const [granted,setGranted]=useState<boolean|null>(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const [retry,setRetry]=useState(0);
 useEffect(()=>{
  let active=true;
  getContributorProfile(uid).then(r=>{if(active)setGranted(!!r.profile?.directPublishing)}).catch(()=>{if(active)setNotice(c("loadError"))});
  return ()=>{active=false};
 },[uid,c,retry]);
 async function change(){
  if(granted===null){setRetry(v=>v+1);return}
  if(!window.confirm(t(granted?"revoke":"grant")+"? "+t("scope")))return;
  setBusy(true);
  try{
    await callBackend("setPublishingAccess",{uid,enabled:!granted});
    setGranted(!granted);setNotice(t("accessSaved"));
  }catch{setNotice(c("loadError"))}finally{setBusy(false)}
 }
 return <section className="w-full space-y-2 rounded-lg border border-border bg-surface-muted p-3 text-sm">
  <h3 className="font-bold text-brand">{t("direct")}</h3><p>{t("scope")}</p>
  {granted===null&&!notice?<span>{c("loading")}</span>:<Button size="sm" disabled={busy} onClick={()=>void change()}>{granted===null?c("retry"):t(granted?"revoke":"grant")}</Button>}
  {notice&&<p role="status">{notice}</p>}
 </section>
}
