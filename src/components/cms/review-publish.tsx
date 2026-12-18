"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ContentLibrary } from "./content-library";
import { useCmsError } from "./use-cms-error";
import { ContentForm } from "./content-form";
import { QuestionSetForm } from "./question-set-form";
import { Button } from "@/components/ui/button";
import { AuthErrorAlert, AuthSuccessAlert } from "@/components/auth/auth-ui";
import { LessonBlocks, StatusBadge, SetPreview } from "./shared";
import {
  AdminTable,
  ConfirmInline,
  EmptyState,
  PageHeader,
  adminTableCellClass,
  adminTableCellMutedClass,
} from "@/components/admin/admin-ui";
import { collectPages } from "@/components/admin/curriculum-explorer-utils";
import { getAdminContext } from "@/services/accounts/admin-service";
import { listCurricula } from "@/services/accounts/curriculum-service";
import {
  approveRevision,
  getContentRevision,
  listContentRevisions,
  manageContentDraft,
  listReviewQueue,
  publishRevision,
  rejectRevision,
  requestRevisionChanges,
  startReview,
  type ContentRevision,
} from "@/services/cms/cms-service";
import { cn } from "@/lib/utils";

/**
 * Unified review → publish workflow (Phase 5J.4): one pipeline surface —
 * Review queue · Drafts · Changes requested · Approved (publish preflight)
 * · Published. Reviewer/publisher actions render only for roles holding the
 * matching permission; the server re-enforces assignment, self-review policy,
 * immutable published revisions and publication validation on every call.
 * Legacy /admin/review and /admin/publishing render this with a preset tab.
 */

type SectionId = "queue" | "drafts" | "changes" | "approved" | "published";
const SECTIONS: readonly SectionId[] = ["queue", "drafts", "changes", "approved", "published"];

export function ReviewPublish({ initialSection }: { initialSection?: string }) {
  const t = useTranslations("auth.cms.reviewPublish");
  const [section, setSection] = useState<SectionId>(
    SECTIONS.includes(initialSection as SectionId) ? (initialSection as SectionId) : "queue",
  );
  const [permissions, setPermissions] = useState<readonly string[]>([]);
  const [override, setOverride] = useState(false);
  const [myUid, setMyUid] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const ctx = await getAdminContext();
        if (!cancelled) {
          setPermissions(ctx.permissions);
          setMyUid(ctx.uid);
          setOverride(ctx.role === "super-admin");
        }
      } catch {
        // Non-admin.access roles (reviewer has it; contributors don't reach
        // admin chrome) — server still enforces every action below.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const [draftId, setDraftId] = useState<string | null>(null);
  const canReview = permissions.includes("content.review");
  const canPublish = permissions.includes("content.publish");

  return (
    <div className="space-y-5">
      <PageHeader title={t("title")} description={t("intro")} />
      <div
        className="inline-flex max-w-full flex-wrap gap-0.5 rounded-lg border border-border bg-surface p-1"
        role="tablist"
        aria-label={t("title")}
      >
        {SECTIONS.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={section === id}
            onClick={() => {
              setDraftId(null);
              setSection(id);
            }}
            className={cn(
              "min-h-8 rounded-md px-3 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand",
              section === id
                ? "bg-brand-soft text-brand-strong"
                : "text-ink-soft hover:bg-surface-muted hover:text-ink",
            )}
          >
            {t(`section.${id}` as never)}
          </button>
        ))}
      </div>

      {draftId && <DraftEditor key={draftId} id={draftId} close={() => setDraftId(null)} />}
      {section === "queue" ? (
        <ReviewQueueSection
          openDraft={setDraftId}
          canOverride={override}
          canReview={canReview}
          myUid={myUid}
        />
      ) : section === "drafts" ? (
        <ContentLibrary key="draft" type="" initialStatus="draft" />
      ) : section === "changes" ? (
        <ContentLibrary key="changes_requested" type="" initialStatus="changes_requested" />
      ) : section === "approved" ? (
        <ApprovedSection openDraft={setDraftId} canPublish={canPublish} />
      ) : (
        <ContentLibrary key="published" type="" initialStatus="published" />
      )}
    </div>
  );
}

function usePermissionPreview() {
  const [preview, setPreview] = useState<ContentRevision | null>(null);
  const [answerKey, setAnswerKey] = useState<Record<string, unknown> | null>(null);
  const [history, setHistory] = useState<readonly ContentRevision[]>([]);
  const open = useCallback(async (revisionId: string) => {
    const result = await getContentRevision(revisionId);
    setPreview(result.revision);
    requestAnimationFrame(() =>
      document.getElementById("rp-preview-title")?.scrollIntoView({ block: "center" }),
    );
    setAnswerKey(result.answerKey);
    setHistory(result.history);
  }, []);
  const close = useCallback(() => {
    setPreview(null);
    setAnswerKey(null);
    setHistory([]);
  }, []);
  return { preview, answerKey, history, open, close };
}

function PreviewPanel({
  preview,
  answerKey,
  history,
  children,
  onClose,
}: {
  preview: ContentRevision;
  answerKey: Record<string, unknown> | null;
  history: readonly ContentRevision[];
  children?: React.ReactNode;
  onClose: () => void;
}) {
  const t = useTranslations("auth.cms.reviewPublish");
  const tr = useTranslations("auth.cms.review");
  const tc = useTranslations("auth.cms.common");
  return (
    <section
      className="space-y-3 rounded-2xl border border-border bg-surface px-4 py-4"
      aria-labelledby="rp-preview-title"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 id="rp-preview-title" className="font-display text-base font-extrabold text-ink">
          {preview.titleEn}
        </h4>
        <StatusBadge status={preview.status} />
      </div>
      <p className="text-xs tabular-nums text-muted">
        {preview.type} · r{preview.revisionNumber} · {String(preview.contentId)}
      </p>
      {preview.type === "video" && preview.videoSourceType === "external" ? (
        <p className="text-sm">
          <a
            className="font-bold text-brand-strong hover:underline"
            href={`https://www.youtube.com/watch?v=${String(preview.externalVideoId ?? "")}`}
            target="_blank"
            rel="noreferrer noopener"
          >
            {tr("watchExternal")}
          </a>
        </p>
      ) : null}
      {preview.type === "question" ? (
        <div className="space-y-2 text-sm leading-6 text-ink-soft">
          <p className="font-semibold text-ink">{String(preview.statementEn ?? "")}</p>
          {Array.isArray(preview.options) && preview.options.length > 0 ? (
            <ul className="list-disc pl-5">
              {(preview.options as { labelEn?: unknown }[]).map((o, i) => (
                <li key={i}>{String(o.labelEn ?? "")}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      <LessonBlocks blocks={preview.blocks} />
      {preview.type === "question_set" && <SetPreview items={preview.questionItems} />}
      {typeof preview.reviewComment === "string" && preview.reviewComment ? (
        <p className="rounded-xl bg-warning-soft px-3 py-2 text-xs font-semibold text-warning">
          {tr("comment")}: {preview.reviewComment}
        </p>
      ) : null}
      {answerKey && <p className="text-sm text-muted">{t("keyStored")}</p>}
      {history.length > 1 ? (
        <div>
          <p className="text-xs font-bold text-muted">{t("history")}</p>
          <ul className="mt-1 space-y-0.5 text-xs text-muted">
            {history.map((h) => (
              <li key={h.id} className="tabular-nums">
                r{h.revisionNumber} · {h.status} ·{" "}
                {typeof h.updatedAt === "string" ? h.updatedAt.slice(0, 10) : "—"}
                {typeof h.reviewComment === "string" && h.reviewComment
                  ? ` — ${h.reviewComment}`
                  : ""}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {children}
      <Button type="button" variant="secondary" size="sm" onClick={onClose}>
        {tc("cancel")}
      </Button>
    </section>
  );
}

function ReviewQueueSection({
  openDraft,
  canOverride,
  canReview,
  myUid,
}: {
  openDraft: (id: string) => void;
  canOverride: boolean;
  canReview: boolean;
  myUid: string | null;
}) {
  const t = useTranslations("auth.cms.reviewPublish");
  const tr = useTranslations("auth.cms.review");
  const tc = useTranslations("auth.cms.common");
  const [items, setItems] = useState<readonly ContentRevision[]>([]);
  const [loading, setLoading] = useState(true);
  const errText = useCmsError();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [quality, setQuality] = useState(false);
  const [comment, setComment] = useState("");
  const { preview, answerKey, history, open, close } = usePermissionPreview();

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems((await listReviewQueue({ limit: 50 })).items);
    } catch (caught) {
      setError(errText(caught));
    } finally {
      setLoading(false);
    }
  }, [errText]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // One automatic retry: first-hit backend cold loads must not strand
      // reviewers on a permanent error state (manual Retry remains too).
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const result = await listReviewQueue({ limit: 50 });
          if (!cancelled) setItems(result.items);
          break;
        } catch (caught) {
          if (cancelled) return;
          if (attempt === 1) setError(errText(caught));
          else await new Promise((resolve) => setTimeout(resolve, 3000));
        }
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [errText]);

  async function act(fn: () => Promise<unknown>, done: string) {
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(done);
      setComment("");
      close();
      await reload();
    } catch (caught) {
      setError(errText(caught));
    }
  }

  const isOwn =
    preview !== null &&
    (preview.contributorUid === myUid ||
      items.some((item) => item.id === preview.id && item.isOwnSubmission));
  const itemIsOwn = (item: ContentRevision) =>
    item.isOwnSubmission === true ||
    (item.isOwnSubmission === undefined && myUid !== null && item.contributorUid === myUid);
  const actionableItems = items.filter((item) => !itemIsOwn(item) || item.actionable === true);
  const ownItems = items.filter((item) => itemIsOwn(item) && !item.actionable);

  const queueColumns = [
    { key: "title", label: t("colTitle") },
    { key: "type", label: t("colType") },
    { key: "status", label: t("colStatus") },
    { key: "actions", label: t("colActions"), className: "text-right" },
  ];

  function queueRow(item: ContentRevision, own: boolean) {
    return (
      <tr key={item.id} className="transition-colors hover:bg-surface-muted/50">
        <td className={adminTableCellClass}>
          <span className="block max-w-72 truncate text-[13px] font-semibold text-ink">
            {item.titleEn}
          </span>
          {itemIsOwn(item) && canOverride ? (
            <span className="block text-xs text-accent-strong">{t("override")}</span>
          ) : null}
          {item.reviewerUid ? (
            <span className="block text-xs tabular-nums text-muted">
              {tr("assigned")} {item.reviewerUid.slice(0, 8)}…
            </span>
          ) : null}
        </td>
        <td className={`${adminTableCellMutedClass} tabular-nums`}>
          {item.type} · r{item.revisionNumber}
        </td>
        <td className={adminTableCellClass}>
          <StatusBadge status={item.status} />
        </td>
        <td className={adminTableCellClass}>
          <span className="flex flex-wrap justify-end gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setQuality(false);
                setComment("");
                void open(item.id).catch((c) => setError(errText(c)));
              }}
            >
              {tr("preview")}
            </Button>
            {canOverride && (
              <DraftAction
                id={item.id}
                operation="withdraw"
                open={(id) => {
                  close();
                  openDraft(id);
                  void reload();
                }}
                onError={setError}
              />
            )}
            {!own && canReview && item.status === "submitted" ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void act(() => startReview(item.id), tr("started"))}
              >
                {tr("startReview")}
              </Button>
            ) : null}
          </span>
        </td>
      </tr>
    );
  }

  return (
    <div className="space-y-4">
      <AuthErrorAlert message={error} />
      <AuthSuccessAlert message={notice} />
      {loading ? (
        <div aria-busy="true" className="h-36 animate-pulse rounded-2xl bg-surface-muted" />
      ) : error ? (
        <Button type="button" variant="secondary" size="md" onClick={() => void reload()}>
          {tc("retry")}
        </Button>
      ) : items.length === 0 ? (
        <EmptyState title={tr("empty")} />
      ) : (
        <div className="space-y-5">
          {actionableItems.length > 0 ? (
            <section aria-labelledby="rp-queue-actionable" className="space-y-2">
              <h3
                id="rp-queue-actionable"
                className="font-display text-base font-extrabold text-ink"
              >
                {t("queueActionable")}
              </h3>
              <AdminTable columns={queueColumns}>
                {actionableItems.map((item) => queueRow(item, false))}
              </AdminTable>
            </section>
          ) : null}
          {ownItems.length > 0 ? (
            <section aria-labelledby="rp-queue-own" className="space-y-2">
              <h3 id="rp-queue-own" className="font-display text-base font-extrabold text-ink">
                {t("queueOwn")}
              </h3>
              <p
                role="note"
                className="rounded-xl bg-warning-soft px-3 py-2 text-xs font-semibold text-warning"
              >
                {t("ownWorkNote")}
              </p>
              <AdminTable columns={queueColumns}>
                {ownItems.map((item) => queueRow(item, true))}
              </AdminTable>
            </section>
          ) : null}
        </div>
      )}

      {preview ? (
        <PreviewPanel preview={preview} answerKey={answerKey} history={history} onClose={close}>
          {myUid &&
          canReview &&
          (preview.status === "submitted" || preview.status === "under_review") ? (
            isOwn && !canOverride ? (
              <p
                role="note"
                className="rounded-xl bg-warning-soft px-3 py-2 text-xs font-semibold text-warning"
              >
                {t("ownWorkNote")}
              </p>
            ) : preview.status === "under_review" &&
              !canOverride &&
              preview.reviewerUid !== myUid ? (
              <p>{tr("assigned")}</p>
            ) : preview.status === "submitted" ? (
              <Button onClick={() => void act(() => startReview(preview.id), tr("started"))}>
                {tr("startReview")}
              </Button>
            ) : (
              <>
                {isOwn && (
                  <label className="flex gap-2 text-sm text-brand">
                    <input
                      type="checkbox"
                      checked={quality}
                      onChange={(e) => setQuality(e.target.checked)}
                    />
                    {t("quality")}
                  </label>
                )}
                <label className="block text-sm font-semibold text-ink-soft">
                  {isOwn ? t("reason") : tr("comment")}
                  <textarea
                    rows={3}
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="md"
                    disabled={isOwn && (!quality || !comment.trim())}
                    onClick={() => {
                      if (window.confirm(tr("approve") + "?"))
                        void act(
                          () => approveRevision(preview.id, comment || undefined, isOwn && quality),
                          tr("approved"),
                        );
                    }}
                  >
                    {tr("approve")}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    onClick={() =>
                      void act(
                        () => requestRevisionChanges(preview.id, comment || undefined),
                        tr("changesRequested"),
                      )
                    }
                  >
                    {tr("requestChanges")}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="md"
                    onClick={() =>
                      void act(
                        () => rejectRevision(preview.id, comment || undefined),
                        tr("rejected"),
                      )
                    }
                  >
                    {tr("reject")}
                  </Button>
                </div>
              </>
            )
          ) : null}
        </PreviewPanel>
      ) : null}
    </div>
  );
}

function ApprovedSection({
  canPublish,
  openDraft,
}: {
  canPublish: boolean;
  openDraft: (id: string) => void;
}) {
  const t = useTranslations("auth.cms.reviewPublish");
  const [items, setItems] = useState<readonly ContentRevision[]>([]);
  const [curriculumStatus, setCurriculumStatus] = useState<Map<string, string | null>>(new Map());
  const [loading, setLoading] = useState(true);
  const errText = useCmsError();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const { preview, answerKey, history, open, close } = usePermissionPreview();

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [approved, curricula] = await Promise.all([
        listContentRevisions({ status: "approved", limit: 50 }),
        collectPages((c) =>
          listCurricula({ limit: 50, ...(c ? { cursor: c } : {}) }).then((r) => ({
            items: r.curricula,
            nextCursor: r.nextCursor,
          })),
        ).catch(() => []),
      ]);
      setItems(approved.items);
      setCurriculumStatus(new Map(curricula.map((c) => [c.id, c.status ?? null])));
    } catch (caught) {
      setError(errText(caught));
    } finally {
      setLoading(false);
    }
  }, [errText]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const approved = await listContentRevisions({ status: "approved", limit: 50 });
        if (!cancelled) setItems(approved.items);
      } catch (caught) {
        if (!cancelled) setError(errText(caught));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [errText]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const curricula = await collectPages((c) =>
          listCurricula({ limit: 50, ...(c ? { cursor: c } : {}) }).then((r) => ({
            items: r.curricula,
            nextCursor: r.nextCursor,
          })),
        );
        if (!cancelled)
          setCurriculumStatus(new Map(curricula.map((c) => [c.id, c.status ?? null])));
      } catch {
        // Preflight degrades to "unknown" labels.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [errText]);

  async function publish(revisionId: string) {
    setError(null);
    setNotice(null);
    try {
      await publishRevision(revisionId);
      setNotice(t("publishedOk"));
      setConfirmingId(null);
      close();
      await reload();
    } catch (caught) {
      setError(errText(caught));
    }
  }

  function preflight(item: ContentRevision): string[] {
    const lines: string[] = [];
    const currStatus = item.curriculumId ? curriculumStatus.get(item.curriculumId) : undefined;
    lines.push(
      currStatus
        ? t("preflightCurriculum", { status: currStatus })
        : t("preflightCurriculumUnknown"),
    );
    if (currStatus && currStatus !== "published") lines.push(t("preflightCurriculumUnpublished"));
    if (item.type === "video" && item.videoSourceType === "upload" && !item.assetId)
      lines.push(t("preflightMissingAsset"));
    if (
      (item.type === "note" || item.type === "resource") &&
      !item.assetId &&
      ["pdf", "image", "worksheet", "diagram"].includes(String(item.resourceKind ?? ""))
    ) {
      lines.push(t("preflightMissingAsset"));
    }
    lines.push(t(item.selfReviewOverride ? "override" : "preflightApproved"));
    return lines;
  }

  return (
    <div className="space-y-4">
      <AuthErrorAlert message={error} />
      <AuthSuccessAlert message={notice} />
      {loading ? (
        <div aria-busy="true" className="h-36 animate-pulse rounded-2xl bg-surface-muted" />
      ) : items.length === 0 ? (
        <EmptyState title={t("emptyApproved")} />
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
          {items.map((item) => {
            const lines = preflight(item);
            const blocked = lines.some((l) => l === t("preflightMissingAsset"));
            return (
              <li key={item.id} className="space-y-2 px-4 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-ink">
                      {item.titleEn}
                    </span>
                    <span className="block text-xs tabular-nums text-muted">
                      {item.type} · r{item.revisionNumber}
                    </span>
                  </span>
                  <StatusBadge status={item.status} />
                  {item.canAuthor && (
                    <DraftAction
                      id={item.id}
                      operation="revise"
                      open={openDraft}
                      onError={setError}
                    />
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void open(item.id).catch((c) => setError(errText(c)))}
                  >
                    {t("preview")}
                  </Button>
                  {canPublish ? (
                    confirmingId === item.id ? (
                      <ConfirmInline
                        prompt={t("confirmPublish")}
                        confirmLabel={t("publish")}
                        onConfirm={() => void publish(item.id)}
                        onCancel={() => setConfirmingId(null)}
                      />
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        disabled={blocked}
                        onClick={() => setConfirmingId(item.id)}
                      >
                        {t("publish")}
                      </Button>
                    )
                  ) : null}
                </div>
                <ul className="space-y-0.5 text-xs text-muted" aria-label={t("preflightTitle")}>
                  {lines.map((line, i) => (
                    <li
                      key={i}
                      className={
                        line === t("preflightMissingAsset")
                          ? "font-semibold text-warning"
                          : undefined
                      }
                    >
                      • {line}
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
      )}
      {preview ? (
        <PreviewPanel preview={preview} answerKey={answerKey} history={history} onClose={close}>
          {canPublish ? (
            <ul className="space-y-0.5 text-xs text-muted" aria-label={t("preflightTitle")}>
              {preflight(preview).map((line, i) => (
                <li key={i}>• {line}</li>
              ))}
            </ul>
          ) : null}
        </PreviewPanel>
      ) : null}
    </div>
  );
}

function DraftAction({
  id,
  operation,
  open,
  onError,
}: {
  id: string;
  operation: "withdraw" | "revise";
  open: (id: string) => void;
  onError: (s: string) => void;
}) {
  const t = useTranslations("auth.cms.library"),
    errorText = useCmsError();
  const [busy, setBusy] = useState(false);
  async function begin() {
    if (busy || !window.confirm(t(operation) + "?")) return;
    setBusy(true);
    try {
      open((await manageContentDraft(id, operation)).revisionId);
    } catch (error) {
      onError(errorText(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Button size="sm" variant="secondary" disabled={busy} onClick={() => void begin()}>
      {t(operation)}
    </Button>
  );
}

function DraftEditor({ id, close }: { id: string; close: () => void }) {
  const { preview, open, answerKey } = usePermissionPreview();
  const t = useTranslations("auth.cms.common"),
    errorText = useCmsError();
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    void open(id).catch((e) => setError(errorText(e)));
    document.getElementById("draft-editor")?.scrollIntoView();
  }, [id, errorText, open]);
  return (
    <section id="draft-editor" className="scroll-mt-20 space-y-3">
      <Button size="sm" variant="secondary" onClick={close}>
        {t("cancel")}
      </Button>
      {error ? (
        <AuthErrorAlert message={error} />
      ) : saved ? (
        <AuthSuccessAlert message={t("saved")} />
      ) : !preview ? (
        t("loading")
      ) : preview.type === "question_set" ? (
        <QuestionSetForm revision={preview} onSaved={() => setSaved(true)} />
      ) : (
        <ContentForm
          type={preview.type}
          revision={preview}
          answerKey={answerKey}
          onSaved={() => setSaved(true)}
        />
      )}
    </section>
  );
}
