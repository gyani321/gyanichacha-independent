"use client";

import { ContentForm } from "./content-form";
import { QuestionSetForm } from "./question-set-form";
import { useCmsError } from "./use-cms-error";
import { useRouter } from "@/i18n/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ref, getDownloadURL } from "firebase/storage";
import { getFirebaseStorage } from "@/lib/firebase/client";
import { Button } from "@/components/ui/button";
import { AuthErrorAlert, AuthSuccessAlert } from "@/components/auth/auth-ui";
import { LessonBlocks, StatusBadge, SetPreview } from "./shared";
import {
  AdminTable,
  ConfirmInline,
  FilterLabel,
  RowActionsMenu,
  adminInputClass,
  adminSelectClass,
  adminTableCellClass,
  adminTableCellMutedClass,
  type RowAction,
} from "@/components/admin/admin-ui";
import { collectPages } from "@/components/admin/curriculum-explorer-utils";
import { listCurricula, type CurriculumRecord } from "@/services/accounts/curriculum-service";
import {
  manageContentDraft,
  publishRevision,
  unpublishContent,
  archiveContentRevision,
  getAsset,
  getContentRevision,
  listContentRevisions,
  listContributorApplications,
  submitContentForReview,
  type ContentRevision,
} from "@/services/cms/cms-service";
import {
  listChapters,
  listTopics,
  type ChapterRecord,
  type TopicRecord,
} from "@/services/cms/cms-service";

/**
 * CMS content library (Phase 5J.4 upgrade): one shared list with academic
 * filters (curriculum/chapter/topic), language + contributor + status +
 * search, cursor pagination ("Load more"), breadcrumb + author context per
 * row, and a safe student-style preview. Server authorization unchanged;
 * failures surface the server's message instead of a generic blob.
 */

interface Props {
  type: string | readonly string[];
  onAddToQuestionSet?: (revision: ContentRevision) => void;
  initialCurriculumId?: string;
  initialChapterId?: string | null;
  initialTopicId?: string | null;
  initialStatus?: string;
  /** Hide the filter bar when the host workspace owns filtering. */
  hideFilters?: boolean;
}

const STATUS_FILTERS = [
  "",
  "draft",
  "submitted",
  "under_review",
  "changes_requested",
  "rejected",
  "approved",
  "published",
  "unpublished",
  "archived",
] as const;

const RESOURCE_KINDS = [
  "pdf",
  "image",
  "worksheet",
  "diagram",
  "revision_notes",
  "formula_sheet",
  "summary",
] as const;

export function ContentLibrary({
  type,
  onAddToQuestionSet,
  initialCurriculumId,
  initialChapterId,
  initialTopicId,
  initialStatus,
}: Props) {
  const t = useTranslations("auth.cms.library");
  const ts = useTranslations("auth.cms.status");
  const errorText = useCmsError();
  const router = useRouter();
  const [editor, setEditor] = useState<{
    item: ContentRevision;
    key: Record<string, unknown> | null;
    duplicate: boolean;
  } | null>(null);
  const [acting, setActing] = useState(false);
  async function edit(id: string, duplicate = false) {
    const result = await getContentRevision(id);
    setEditor({ item: result.revision, key: result.answerKey, duplicate });
    requestAnimationFrame(() => document.getElementById("revision-editor-" + id)?.scrollIntoView());
  }
  function saved() {
    setEditor(null);
    setNotice(tc("saved"));
    setReloadKey((k) => k + 1);
  }
  const tc = useTranslations("auth.cms.common");
  const [items, setItems] = useState<readonly ContentRevision[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [status, setStatus] = useState(initialStatus ?? "");
  const [search, setSearch] = useState("");
  const [language, setLanguage] = useState("");
  const [contributorUid, setContributorUid] = useState("");
  const [kind, setKind] = useState("");
  const [curriculumId, setCurriculumId] = useState(initialCurriculumId ?? "");
  const [chapterId, setChapterId] = useState<string | null>(initialChapterId ?? null);
  const [topicId, setTopicId] = useState<string | null>(initialTopicId ?? null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [preview, setPreview] = useState<ContentRevision | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [history, setHistory] = useState<readonly ContentRevision[]>([]);

  const [curricula, setCurricula] = useState<readonly CurriculumRecord[]>([]);
  const [chapters, setChapters] = useState<readonly ChapterRecord[]>([]);
  const [topics, setTopics] = useState<readonly TopicRecord[]>([]);
  const [authorNames, setAuthorNames] = useState<Map<string, string>>(new Map());
  const typesKey: string = Array.isArray(type) ? type.join(",") : (type as string);
  const types = useMemo(() => typesKey.split(","), [typesKey]);

  // Reference maps for breadcrumbs/authors (best-effort, bounded).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [curr, chaps, tops] = await Promise.all([
          collectPages((c) =>
            listCurricula({ limit: 50, ...(c ? { cursor: c } : {}) }).then((r) => ({
              items: r.curricula,
              nextCursor: r.nextCursor,
            })),
          ),
          collectPages((c) => listChapters({ limit: 50, ...(c ? { cursor: c } : {}) })),
          collectPages((c) => listTopics({ limit: 50, ...(c ? { cursor: c } : {}) })),
        ]);
        if (!cancelled) {
          setCurricula(curr);
          setChapters(chaps);
          setTopics(tops);
        }
      } catch {
        // Breadcrumbs degrade to curriculum ids; library itself still works.
      }
      try {
        const apps = await listContributorApplications({ limit: 50 });
        if (!cancelled) {
          setAuthorNames(
            new Map(apps.applications.map((a) => [a.uid, a.displayName ?? a.email ?? a.uid])),
          );
        }
      } catch {
        // Non-super-admins cannot list applications; uids shown short.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const curriculaById = useMemo(() => new Map(curricula.map((c) => [c.id, c])), [curricula]);
  const chaptersById = useMemo(() => new Map(chapters.map((c) => [c.id, c])), [chapters]);
  const topicsById = useMemo(() => new Map(topics.map((tp) => [tp.id, tp])), [topics]);

  const fetchPage = useCallback(
    async (cursorIn?: string) => {
      const base = {
        ...(status ? { status } : {}),
        ...(search ? { search } : {}),
        ...(language ? { language } : {}),
        ...(contributorUid ? { contributorUid } : {}),
        ...(curriculumId ? { curriculumId } : {}),
        ...(chapterId ? { chapterId } : {}),
        ...(topicId ? { topicId } : {}),
        ...(cursorIn ? { cursor: cursorIn } : {}),
        limit: 50,
      };
      const results = await Promise.all(
        types.map((tp) => listContentRevisions({ ...base, ...(tp ? { type: tp } : {}) })),
      );
      const merged = results
        .flatMap((r) => r.items)
        .sort((a, b) => String(b.updatedAt ?? "").localeCompare(String(a.updatedAt ?? "")));
      const nextCursor = results.map((r) => r.nextCursor ?? null).find(Boolean) ?? null;
      return { merged, nextCursor };
    },
    [types, status, search, language, contributorUid, curriculumId, chapterId, topicId],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const { merged, nextCursor } = await fetchPage();
        if (!cancelled) {
          setItems(merged);
          setCursor(nextCursor);
          setError(null);
        }
      } catch (caught) {
        if (!cancelled) setError(errorText(caught));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchPage, reloadKey, errorText]);

  async function loadMore() {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const { merged, nextCursor } = await fetchPage(cursor);
      setItems((prev) => {
        const seen = new Set(prev.map((i) => i.id));
        return [...prev, ...merged.filter((i) => !seen.has(i.id))];
      });
      setCursor(nextCursor);
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setLoadingMore(false);
    }
  }

  async function openPreview(revision: ContentRevision) {
    setError(null);
    try {
      const result = await getContentRevision(revision.id);
      setPreview(result.revision);
      requestAnimationFrame(() => document.getElementById("cms-preview-title")?.scrollIntoView());
      setHistory(result.history);
      setPreviewUrl(null);
      const assetId = typeof result.revision.assetId === "string" ? result.revision.assetId : null;
      if (assetId) {
        const asset = await getAsset(assetId).catch(() => null);
        const path = asset?.asset.path;
        if (typeof path === "string") {
          const url = await getDownloadURL(ref(getFirebaseStorage(), path)).catch(() => null);
          setPreviewUrl(url);
        }
      }
    } catch (caught) {
      setError(errorText(caught));
    }
  }

  async function act(revisionId: string, fn: () => Promise<unknown>, done: string) {
    setError(null);
    if (acting) return;
    setActing(true);
    setNotice(null);
    try {
      await fn();
      if (preview?.id === revisionId) setPreview(null);
      setNotice(done);
      setConfirmingId(null);
      setReloadKey((k) => k + 1);
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setActing(false);
    }
  }

  const contributorOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const item of items) {
      if (item.contributorUid && !seen.has(item.contributorUid)) {
        seen.set(
          item.contributorUid,
          authorNames.get(item.contributorUid) ?? item.contributorUid.slice(0, 8),
        );
      }
    }
    return [...seen.entries()];
  }, [items, authorNames]);

  const visibleItems = kind ? items.filter((i) => i.resourceKind === kind) : items;

  function breadcrumb(item: ContentRevision): string {
    const parts: string[] = [];
    const curr = item.curriculumId ? curriculaById.get(item.curriculumId) : undefined;
    if (curr) parts.push(`${curr.titleEn ?? curr.id} · Class ${curr.grade ?? "—"}`);
    else if (item.curriculumId) parts.push(item.curriculumId);
    const chap = item.chapterId ? chaptersById.get(item.chapterId) : undefined;
    if (chap) parts.push(chap.titleEn ?? chap.id);
    const top = item.topicId ? topicsById.get(item.topicId) : undefined;
    if (top) parts.push(top.titleEn ?? top.id);
    return parts.join(" · ");
  }

  return (
    <div className="space-y-4">
      <AuthErrorAlert message={error} />
      <AuthSuccessAlert message={notice} />
      {editor && (
        <section
          id={"revision-editor-" + editor.item.id}
          key={editor.item.id + editor.duplicate}
          className="space-y-4 rounded-lg border border-border bg-surface p-4"
        >
          <div className="flex justify-between">
            <h3 className="font-bold">
              {t(editor.duplicate ? "duplicate" : "edit")} · {editor.item.titleEn}
            </h3>
            <Button variant="ghost" onClick={() => setEditor(null)}>
              {tc("cancel")}
            </Button>
          </div>
          {editor.item.type === "question_set" ? (
            <QuestionSetForm revision={editor.item} duplicate={editor.duplicate} onSaved={saved} />
          ) : (
            <ContentForm
              type={editor.item.type}
              revision={editor.duplicate ? null : editor.item}
              duplicateOf={editor.duplicate ? editor.item : null}
              answerKey={editor.key}
              onSaved={saved}
            />
          )}
        </section>
      )}

      <div className="flex flex-wrap items-end gap-2 rounded-lg border border-border bg-surface p-3 shadow-card [&>label]:w-44 [&>label]:shrink-0">
        <FilterLabel label={tc("curriculum")}>
          <select
            className={adminSelectClass}
            value={curriculumId}
            onChange={(e) => {
              setCurriculumId(e.target.value);
              setChapterId(null);
              setTopicId(null);
            }}
          >
            <option value="">{tc("selectCurriculum")}</option>
            {curricula.map((c) => (
              <option key={c.id} value={c.id}>
                {c.titleEn ?? c.id} (Class {c.grade ?? "—"})
              </option>
            ))}
          </select>
        </FilterLabel>
        <FilterLabel label={tc("chapter")}>
          <select
            className={adminSelectClass}
            value={chapterId ?? ""}
            disabled={!curriculumId}
            onChange={(e) => {
              setChapterId(e.target.value || null);
              setTopicId(null);
            }}
          >
            <option value="">{tc("noChapter")}</option>
            {chapters
              .filter((c) => c.curriculumId === curriculumId)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.chapterNumber ?? ""}. {c.titleEn ?? c.id}
                </option>
              ))}
          </select>
        </FilterLabel>
        <FilterLabel label={tc("topic")}>
          <select
            className={adminSelectClass}
            value={topicId ?? ""}
            disabled={!chapterId}
            onChange={(e) => setTopicId(e.target.value || null)}
          >
            <option value="">{tc("noTopic")}</option>
            {topics
              .filter((tp) => tp.chapterId === chapterId)
              .map((tp) => (
                <option key={tp.id} value={tp.id}>
                  {tp.order ?? ""}. {tp.titleEn ?? tp.id}
                </option>
              ))}
          </select>
        </FilterLabel>
        <FilterLabel label={tc("status")}>
          <select
            className={adminSelectClass}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">{tc("allStatuses")}</option>
            {STATUS_FILTERS.filter(Boolean).map((s) => (
              <option key={s} value={s}>
                {ts.has(s) ? ts(s) : s}
              </option>
            ))}
          </select>
        </FilterLabel>
        <FilterLabel label={t("author")}>
          <select
            className={adminSelectClass}
            value={contributorUid}
            onChange={(e) => setContributorUid(e.target.value)}
          >
            <option value="">{t("allContributors")}</option>
            {contributorOptions.map(([uid, label]) => (
              <option key={uid} value={uid}>
                {label}
              </option>
            ))}
          </select>
        </FilterLabel>
        <FilterLabel label={t("allLanguages")}>
          <select
            className={adminSelectClass}
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            <option value="">{t("allLanguages")}</option>
            <option value="en">English</option>
            <option value="hi">हिन्दी</option>
            <option value="mr">मराठी</option>
            <option value="gu">ગુજરાતી</option>
          </select>
        </FilterLabel>
        <FilterLabel label={t("kind")}>
          <select
            className={adminSelectClass}
            value={kind}
            onChange={(e) => setKind(e.target.value)}
          >
            <option value="">{t("allKinds")}</option>
            {RESOURCE_KINDS.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </FilterLabel>
        <FilterLabel label={tc("search")}>
          <input
            className={adminInputClass}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </FilterLabel>
        <Button
          type="button"
          variant="secondary"
          size="md"
          onClick={() => setReloadKey((k) => k + 1)}
        >
          {tc("retry")}
        </Button>
      </div>

      {loading ? (
        <div
          aria-busy="true"
          role="status"
          className="h-36 animate-pulse rounded-2xl bg-surface-muted"
        />
      ) : visibleItems.length === 0 ? (
        <p className="text-sm text-muted">{t("empty")}</p>
      ) : (
        <>
          <AdminTable
            caption={t("colTitle")}
            columns={[
              { key: "title", label: t("colTitle") },
              { key: "type", label: t("colType") },
              { key: "location", label: t("colLocation") },
              { key: "author", label: t("colAuthor") },
              { key: "language", label: t("colLanguage") },
              { key: "status", label: t("colStatus") },
              { key: "revision", label: t("colRevision") },
              { key: "updated", label: t("colUpdated") },
              { key: "actions", label: t("colActions"), className: "text-right" },
            ]}
          >
            {visibleItems.map((item) => {
              const menuItems: RowAction[] = [];
              const editable =
                item.canAuthor && ["draft", "changes_requested"].includes(item.status);
              function action(key: string, onSelect: () => void) {
                menuItems.push({ key, label: t(key), disabled: acting, onSelect });
              }
              function begin(operation: "restore" | "withdraw" | "revise") {
                action(operation, () => {
                  if (window.confirm(t(operation) + " · " + item.titleEn + "?"))
                    void act(
                      item.id,
                      async () => {
                        const draft = await manageContentDraft(item.id, operation);
                        await edit(draft.revisionId);
                      },
                      tc("saved"),
                    );
                });
              }
              if (editable)
                action("edit", () => void edit(item.id).catch((e) => setError(errorText(e))));
              if (item.canAuthor && ["archived", "draft"].includes(item.status))
                action(
                  "duplicate",
                  () => void edit(item.id, true).catch((e) => setError(errorText(e))),
                );
              if (item.canAuthor && ["submitted", "under_review"].includes(item.status))
                begin("withdraw");
              if (item.canAuthor && item.status === "archived") begin("restore");
              if (item.canAuthor && ["approved", "published", "unpublished"].includes(item.status))
                begin("revise");
              if (item.canReview && ["submitted", "under_review"].includes(item.status))
                action("review", () => router.push("/admin/review-publish?section=queue"));
              if (item.canPublish && item.status === "approved")
                action("publish", () => {
                  if (window.confirm(t("publish") + " · " + item.titleEn + "?"))
                    void act(item.id, () => publishRevision(item.id), t("published"));
                });
              if (item.canPublish && item.status === "published")
                action("unpublish", () => {
                  const reason = window.prompt(t("reason"));
                  if (reason?.trim())
                    void act(
                      item.id,
                      () => unpublishContent(item.id, reason.trim()),
                      t("unpublished"),
                    );
                });
              if (
                onAddToQuestionSet &&
                item.type === "question" &&
                ["approved", "published"].includes(item.status)
              )
                action("addToSet", () => onAddToQuestionSet(item));
              if (editable)
                action(item.status === "draft" ? "submit" : "resubmit", () => {
                  if (window.confirm(t("submit") + "?"))
                    void act(item.id, () => submitContentForReview(item.id), t("submitted"));
                });
              if (item.canAuthor && !["published", "archived"].includes(item.status))
                action("archive", () => setConfirmingId(item.id));
              return (
                <tr key={item.id} className="transition-colors hover:bg-surface-muted/50">
                  <td className={adminTableCellClass}>
                    <span className="block max-w-56 truncate text-[13px] font-semibold text-ink">
                      {item.titleEn}
                    </span>
                    {typeof item.reviewComment === "string" && item.reviewComment ? (
                      <span className="mt-0.5 block max-w-56 truncate text-xs text-warning">
                        {item.reviewComment}
                      </span>
                    ) : null}
                  </td>
                  <td className={adminTableCellMutedClass}>
                    {item.type}
                    {typeof item.resourceKind === "string" ? ` · ${item.resourceKind}` : ""}
                  </td>
                  <td className={`${adminTableCellMutedClass} max-w-64 truncate`}>
                    {breadcrumb(item) || "—"}
                  </td>
                  <td className={adminTableCellMutedClass}>
                    {authorNames.get(item.contributorUid) ??
                      item.contributorUid?.slice(0, 8) ??
                      "—"}
                  </td>
                  <td className={adminTableCellMutedClass}>{item.language ?? "—"}</td>
                  <td className={adminTableCellClass}>
                    <StatusBadge status={item.status} />
                  </td>
                  <td className={`${adminTableCellMutedClass} tabular-nums`}>
                    r{item.revisionNumber}
                  </td>
                  <td className={`${adminTableCellMutedClass} tabular-nums`}>
                    {typeof item.updatedAt === "string" ? item.updatedAt.slice(0, 10) : "—"}
                  </td>
                  <td className={adminTableCellClass + " sticky right-0 bg-surface"}>
                    {confirmingId === item.id ? (
                      <ConfirmInline
                        prompt={t("confirmArchive")}
                        confirmLabel={t("archive")}
                        onConfirm={() =>
                          void act(item.id, () => archiveContentRevision(item.id), t("archived"))
                        }
                        onCancel={() => setConfirmingId(null)}
                      />
                    ) : (
                      <span className="flex items-center justify-end gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => void openPreview(item)}
                        >
                          {t("preview")}
                        </Button>
                        {editable && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => void edit(item.id).catch((e) => setError(errorText(e)))}
                          >
                            {tc("edit")}
                          </Button>
                        )}
                        <RowActionsMenu label={t("rowActions")} items={menuItems} />
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </AdminTable>
          {cursor ? (
            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={loadingMore}
              onClick={() => void loadMore()}
            >
              {loadingMore ? tc("loading") : t("loadMore")}
            </Button>
          ) : null}
        </>
      )}

      {preview ? (
        <section
          aria-labelledby="cms-preview-title"
          className="space-y-3 rounded-2xl border border-border bg-surface px-4 py-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="cms-preview-title" className="font-display text-base font-extrabold text-ink">
              {preview.titleEn}
            </h3>
            <StatusBadge status={preview.status} />
          </div>
          <p className="text-xs font-semibold text-muted">
            {breadcrumb(preview)} · {preview.type} · revision {preview.revisionNumber}
          </p>
          {typeof preview.descriptionEn === "string" && preview.descriptionEn ? (
            <p className="text-sm leading-6 text-ink-soft">{preview.descriptionEn}</p>
          ) : null}
          {preview.type === "video" && preview.videoSourceType === "external" ? (
            <p className="text-sm">
              <a
                className="font-bold text-brand-strong hover:underline"
                href={`https://www.youtube.com/watch?v=${String(preview.externalVideoId ?? "")}`}
                target="_blank"
                rel="noreferrer noopener"
              >
                {t("watchExternal")}
              </a>
            </p>
          ) : null}
          {previewUrl ? (
            preview.type === "video" ? (
              <video
                controls
                preload="metadata"
                src={previewUrl}
                className="max-h-80 w-full rounded-xl bg-black"
              />
            ) : (
              <p className="text-sm">
                <a
                  className="font-bold text-brand-strong hover:underline"
                  href={previewUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  {t("openFile")}
                </a>
              </p>
            )
          ) : null}
          {preview.type === "question" ? (
            <div className="space-y-2 text-sm leading-6 text-ink-soft">
              <p className="font-semibold text-ink">{String(preview.statementEn ?? "")}</p>
              {Array.isArray(preview.options) && preview.options.length > 0 ? (
                <ul className="list-disc pl-5">
                  {(preview.options as { id?: unknown; labelEn?: unknown }[]).map((o, i) => (
                    <li key={i}>{String(o.labelEn ?? "")}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
          <LessonBlocks blocks={preview.blocks} />
          {preview.type === "question_set" && <SetPreview items={preview.questionItems} />}

          {history.length > 1 ? (
            <p className="text-xs text-muted">
              {t("history")}:{" "}
              {history
                .map((h) => `r${h.revisionNumber} (${ts.has(h.status) ? ts(h.status) : h.status})`)
                .join(" · ")}
            </p>
          ) : null}
          <Button type="button" variant="secondary" size="sm" onClick={() => setPreview(null)}>
            {t("closePreview")}
          </Button>
        </section>
      ) : null}
    </div>
  );
}
