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
  EmptyState,
  PageHeader,
  adminTableCellClass,
  adminTableCellMutedClass,
} from "@/components/admin/admin-ui";
import { getAdminContext } from "@/services/accounts/admin-service";
import {
  approveRevision,
  getContentRevision,
  manageContentDraft,
  listReviewQueue,
  rejectRevision,
  requestRevisionChanges,
  startReview,
  type ContentRevision,
} from "@/services/cms/cms-service";
import { cn } from "@/lib/utils";

import { callBackend } from "@/lib/firebase/callable-transport";
import { AssessmentLibrary } from "./assessment-library";
import { editorField } from "./editor-tools";

const sections = [
  "all",
  "published",
  "draft",
  "unpublished",
  "archived",
  "reports",
  "legacy",
  "assessments",
  "queue",
];
export function ReviewPublish({ initialSection }: { initialSection?: string }) {
  const d = useTranslations("auth.cms.direct"),
    ts = useTranslations("auth.cms.status"),
    t = useTranslations("auth.cms.reviewPublish");
  const [section, setSection] = useState(
    initialSection === "approved" || initialSection === "changes"
      ? "legacy"
      : initialSection === "drafts"
        ? "draft"
        : sections.includes(initialSection ?? "")
          ? initialSection!
          : "all",
  );
  const [context, setContext] = useState<Awaited<ReturnType<typeof getAdminContext>> | null>(null);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const errorText = useCmsError();
  useEffect(() => {
    let active = true;
    getAdminContext()
      .then((r) => {
        if (active) setContext(r);
      })
      .catch((e) => {
        if (active) setError(errorText(e));
      });
    return () => {
      active = false;
    };
  }, [errorText]);
  const admin = context?.role === "super-admin",
    review = !!context?.permissions.includes("content.review");
  return (
    <div className="space-y-5">
      <PageHeader title={d("moderation")} description={d("moderationIntro")} />
      <AuthErrorAlert message={error} />
      <nav
        className="flex flex-wrap gap-1 rounded-lg border border-border bg-surface p-1"
        aria-label={d("moderation")}
      >
        {sections
          .filter((id) => (id === "reports" ? admin : id === "queue" ? review : true))
          .map((id) => (
            <button
              key={id}
              data-leave-editor=""
              type="button"
              className={cn(
                "min-h-10 rounded-md px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-brand",
                section === id ? "bg-brand text-on-brand" : "text-ink-soft hover:bg-brand-soft",
              )}
              aria-pressed={section === id}
              onClick={() => {
                setSection(id);
                setDraftId(null);
              }}
            >
              {id === "queue" ? t("section.queue") : ts.has(id) ? ts(id) : d(id)}
            </button>
          ))}
      </nav>
      {section === "reports" ? (
        admin && <Reports />
      ) : section === "assessments" ? (
        <AssessmentLibrary />
      ) : section === "queue" ? (
        review && (
          <>
            {draftId && <DraftEditor key={draftId} id={draftId} close={() => setDraftId(null)} />}
            <ReviewQueueSection
              openDraft={setDraftId}
              canOverride={admin}
              canReview={review}
              myUid={context?.uid ?? null}
            />
          </>
        )
      ) : (
        <ContentLibrary type="" initialStatus={section === "all" ? "" : section} key={section} />
      )}
    </div>
  );
}

type Report = {
  id: string;
  kind: string;
  category: string;
  contentId: string;
  revisionId: string;
  description: string;
  status: string;
  reason: string | null;
  createdAt: string;
  version: string;
};
function Reports() {
  const statusLabel = useTranslations("auth.cms.reportStatus");
  const d = useTranslations("auth.cms.direct"),
    c = useTranslations("auth.cms.common"),
    lib = useTranslations("auth.cms.library");
  const errorText = useCmsError(),
    { preview, answerKey, history, open, close } = usePermissionPreview();
  const [rows, setRows] = useState<Report[]>([]),
    [current, setCurrent] = useState<Report | null>(null);
  const [reason, setReason] = useState(""),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [filter, setFilter] = useState(""),
    [search, setSearch] = useState(""),
    [busy, setBusy] = useState(true),
    [reload, setReload] = useState(0);
  const [cursor, setCursor] = useState<string | null>(null);
  const load = useCallback(
    (after?: string, signal?: AbortSignal) =>
      callBackend<Record<string, string>, { items: Report[]; nextCursor: string | null }>(
        "contentModeration",
        { operation: "list", ...(after ? { cursor: after } : {}) },
      )
        .then((result) => {
          if (signal?.aborted) return;
          setRows((old) =>
            [...(after ? old : []), ...result.items].sort((a, b) =>
              b.createdAt.localeCompare(a.createdAt),
            ),
          );
          setCursor(result.nextCursor);
        })
        .catch((e) => {
          if (!signal?.aborted) setError(errorText(e));
        })
        .finally(() => {
          if (!signal?.aborted) setBusy(false);
        }),
    [errorText],
  );
  useEffect(() => {
    const controller = new AbortController();
    void load(undefined, controller.signal);
    return () => controller.abort();
  }, [load, reload]);
  async function decide(decision: string) {
    if (!current) return;
    if (reason.trim().length < 3) {
      setError(d("reasonError"));
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await callBackend("contentModeration", {
        operation: "decide",
        id: current.id,
        expectedVersion: current.version,
        decision,
        reason,
      });
      setNotice(d("decision"));
      setCurrent(null);
      close();
      setReload((v) => v + 1);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  const choices = ["investigating", "corrections", "dismissed", "resolved"];
  const filtered = rows.filter(
    (r) =>
      (!filter || r.status === filter) &&
      [r.contentId, r.description, d(r.category)].some((v) =>
        v.toLowerCase().includes(search.toLowerCase()),
      ),
  );
  return (
    <div className="space-y-4">
      <AuthSuccessAlert message={notice} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          {c("search")}
          <input
            className={editorField}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label>
          {c("status")}
          <select
            className={editorField}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">{c("allStatuses")}</option>
            {["open", ...choices].map((v) => (
              <option key={v} value={v}>
                {statusLabel(v)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {busy && <p role="status">{c("loading")}</p>}
      {!busy && !filtered.length && <EmptyState title={lib("empty")} />}
      <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
        {filtered.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm">
            <div className="min-w-0 flex-1">
              <strong>
                {d(r.category)} · {statusLabel(r.status)}
              </strong>
              <p className="break-all text-xs text-muted">
                {new Date(r.createdAt).toLocaleString()} · {r.revisionId}
              </p>
              <p className="break-words">{r.description}</p>
              {r.reason && <p className="text-brand">{r.reason}</p>}
            </div>
            <Button
              data-leave-editor=""
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() => {
                close();
                setCurrent(r);
                setReason("");
                setError("");
                setNotice("");
                if (r.kind !== "assessment")
                  void open(r.revisionId).catch((e) => setError(errorText(e)));
              }}
            >
              {d("reportPreview")}
            </Button>
          </li>
        ))}
      </ul>
      {cursor && (
        <Button
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void load(cursor);
          }}
        >
          {lib("loadMore")}
        </Button>
      )}
      {error && (
        <>
          <AuthErrorAlert message={error} />
          <Button
            variant="ghost"
            onClick={() => {
              setError("");
              setReload((v) => v + 1);
            }}
          >
            {c("retry")}
          </Button>
        </>
      )}
      {current && (
        <section key={current.id} className="space-y-4">
          {preview && preview.id === current.revisionId && (
            <PreviewPanel
              preview={preview}
              answerKey={answerKey}
              history={history}
              onClose={close}
            />
          )}
          <label className="block text-sm font-semibold">
            {d("decisionReason")}
            <textarea
              className={editorField}
              maxLength={1000}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            {choices.map((v) => (
              <Button
                key={v}
                size="sm"
                variant={v === "resolved" ? "primary" : "secondary"}
                disabled={busy}
                onClick={() => void decide(v)}
              >
                {d(v)}
              </Button>
            ))}
          </div>
          <h3 className="font-bold">{d("editCurrent")}</h3>
          {current.kind === "assessment" ? (
            <AssessmentLibrary assessmentId={current.contentId} affected={current.revisionId} />
          ) : (
            <ContentLibrary type="" initialSearch={current.contentId} />
          )}
        </section>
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
  const studio = useTranslations("auth.cms.studio");
  const direct = useTranslations("auth.cms.direct");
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
        {preview.type === "question_set" ? direct("set") : studio("type." + preview.type)} · r
        {preview.revisionNumber} · {String(preview.contentId)}
      </p>
      {preview.titleHi && (
        <p lang="hi" className="font-bold">
          {preview.titleHi}
        </p>
      )}
      {typeof preview.descriptionEn === "string" && (
        <p className="whitespace-pre-wrap text-sm">{preview.descriptionEn}</p>
      )}
      {typeof preview.descriptionHi === "string" && (
        <p lang="hi" className="whitespace-pre-wrap text-sm">
          {preview.descriptionHi}
        </p>
      )}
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
          {typeof preview.statementHi === "string" && <p lang="hi">{preview.statementHi}</p>}
          {Array.isArray(preview.options) && preview.options.length > 0 ? (
            <ul className="list-disc pl-5">
              {(preview.options as { labelEn?: unknown; labelHi?: string }[]).map((o, i) => (
                <li key={i}>
                  {String(o.labelEn ?? "")}
                  {o.labelHi && <span lang="hi"> · {o.labelHi}</span>}
                </li>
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
                r{h.revisionNumber} · <StatusBadge status={h.status} /> ·{" "}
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
  const studio = useTranslations("auth.cms.studio");
  const direct = useTranslations("auth.cms.direct");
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

  async function act(fn: () => Promise<unknown>, done: string, reopen?: string) {
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(done);
      setComment("");
      close();
      await reload();
      if (reopen) await open(reopen);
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
          {item.type === "question_set" ? direct("set") : studio("type." + item.type)} · r
          {item.revisionNumber}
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
                onClick={() => void act(() => startReview(item.id), tr("started"), item.id)}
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
              <Button
                onClick={() => void act(() => startReview(preview.id), tr("started"), preview.id)}
              >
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
      <Button data-leave-editor="" size="sm" variant="secondary" onClick={close}>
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
