"use client";

import { callBackend } from "@/lib/firebase/callable-transport";
import { getReason, publishLabel } from "./editor-tools";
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
import { FilterLabel, adminInputClass, adminSelectClass } from "@/components/admin/admin-ui";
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
  initialSearch?: string;
  onInteract?: () => void;
}

const STATUS_FILTERS = [
  "",
  "draft",
  "changes",
  "legacy",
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
  initialSearch,
  onInteract,
}: Props) {
  const t = useTranslations("auth.cms.library");
  const d = useTranslations("auth.cms.direct"),
    studio = useTranslations("auth.cms.studio");
  const [events, setEvents] = useState<Awaited<ReturnType<typeof getContentRevision>>["events"]>(
    [],
  );
  const [typeFilter, setTypeFilter] = useState("");
  const ts = useTranslations("auth.cms.status");
  const eventLabel = useTranslations("auth.cms.event");
  const errorText = useCmsError();
  const router = useRouter();
  const [editor, setEditor] = useState<{
    item: ContentRevision;
    key: Record<string, unknown> | null;
    duplicate: boolean;
  } | null>(null);
  const [acting, setActing] = useState(false);
  async function edit(id: string, duplicate = false) {
    onInteract?.();
    setNotice(null);
    setPreview(null);
    const result = await getContentRevision(id);
    setEditor({ item: result.revision, key: result.answerKey, duplicate });
    requestAnimationFrame(() => document.getElementById("revision-editor-" + id)?.scrollIntoView());
  }
  function saved(_id?: string, published?: boolean) {
    setEditor(null);
    setNotice(published ? t("published") : tc("saved"));
    setReloadKey((k) => k + 1);
  }
  const tc = useTranslations("auth.cms.common");
  const [items, setItems] = useState<readonly ContentRevision[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [status, setStatus] = useState(initialStatus ?? "");
  const [search, setSearch] = useState(initialSearch ?? "");
  const [query, setQuery] = useState(initialSearch ?? "");
  useEffect(() => {
    const id = window.setTimeout(() => setQuery(search.trim()), 250);
    return () => window.clearTimeout(id);
  }, [search]);
  const [language, setLanguage] = useState("");
  const [contributorUid, setContributorUid] = useState("");
  const [kind, setKind] = useState("");
  const [curriculumId, setCurriculumId] = useState(initialCurriculumId ?? "");
  const [chapterId, setChapterId] = useState<string | null>(initialChapterId ?? null);
  const [topicId, setTopicId] = useState<string | null>(initialTopicId ?? null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [preview, setPreview] = useState<ContentRevision | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [history, setHistory] = useState<readonly ContentRevision[]>([]);

  const [curricula, setCurricula] = useState<readonly CurriculumRecord[]>([]);
  const [chapters, setChapters] = useState<readonly ChapterRecord[]>([]);
  const [topics, setTopics] = useState<readonly TopicRecord[]>([]);
  const [authorNames, setAuthorNames] = useState<Map<string, string>>(new Map());
  const typesKey: string = Array.isArray(type) ? type.join(",") : (type as string);
  const types = useMemo(() => (typesKey || typeFilter).split(","), [typesKey, typeFilter]);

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
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // The directory is restricted to Super Admin. Other actors see scoped rows only.
  const showDirectory = items.some((item) => item.canModerate);
  useEffect(() => {
    if (!showDirectory) return;
    let active = true;
    listContributorApplications({ limit: 50 })
      .then(({ applications }) => {
        if (active)
          setAuthorNames(
            new Map(applications.map((a) => [a.uid, a.displayName ?? a.uid.slice(0, 8)])),
          );
      })
      .catch(() => {
        /* Short author references remain usable. */
      });
    return () => {
      active = false;
    };
  }, [showDirectory]);

  const curriculaById = useMemo(() => new Map(curricula.map((c) => [c.id, c])), [curricula]);
  const chaptersById = useMemo(() => new Map(chapters.map((c) => [c.id, c])), [chapters]);
  const topicsById = useMemo(() => new Map(topics.map((tp) => [tp.id, tp])), [topics]);

  const fetchPage = useCallback(
    async (cursorIn?: string) => {
      const base = {
        workspace: true,
        ...(status ? { status } : {}),
        ...(query ? { search: query } : {}),
        ...(language ? { language } : {}),
        ...(contributorUid ? { contributorUid } : {}),
        ...(curriculumId ? { curriculumId } : {}),
        ...(chapterId ? { chapterId } : {}),
        ...(topicId ? { topicId } : {}),
        ...(cursorIn ? { cursor: cursorIn } : {}),
        limit: 50,
      };
      const { items: rows, nextCursor } = await listContentRevisions({
        ...base,
        ...(types.length > 1 ? { types } : types[0] ? { type: types[0] } : {}),
      });
      const merged = [...rows].sort((a, b) =>
        String(b.updatedAt ?? "").localeCompare(String(a.updatedAt ?? "")),
      );
      return { merged, nextCursor: nextCursor ?? null };
    },
    [types, status, query, language, contributorUid, curriculumId, chapterId, topicId],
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
    onInteract?.();
    setError(null);
    try {
      const result = await getContentRevision(revision.id);
      setPreview(result.revision);
      requestAnimationFrame(() => document.getElementById("cms-preview-title")?.scrollIntoView());
      setHistory(result.history);
      setEvents(result.events);
      setPreviewUrl(null);
      const assetId = typeof result.revision.assetId === "string" ? result.revision.assetId : null;
      if (assetId) {
        const asset = await getAsset(assetId).catch(() => null);
        const path = asset?.asset.path;
        if (typeof path === "string") {
          const url = await Promise.resolve()
            .then(() => getDownloadURL(ref(getFirebaseStorage(), path)))
            .catch(() => null);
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
    onInteract?.();
    setActing(true);
    setNotice(null);
    try {
      await fn();
      if (preview?.id === revisionId) setPreview(null);
      setNotice(done);

      setReloadKey((k) => k + 1);
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setActing(false);
    }
  }

  function restore(item: ContentRevision, operation: "history" | "restore") {
    if (!window.confirm(d("previous") + " · " + item.titleEn + "?")) return;
    void act(
      item.id,
      async () => {
        const draft = await manageContentDraft(item.id, operation, item.version);
        setPreview(null);
        await edit(draft.revisionId);
      },
      tc("saved"),
    );
  }
  const contributorOptions = useMemo(() => {
    const seen = new Map<string, string>(authorNames);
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

  if (editor)
    return (
      <section
        id={"revision-editor-" + editor.item.id}
        key={editor.item.id + editor.duplicate}
        className="scroll-mt-16 space-y-4 rounded-lg border border-border bg-surface p-4"
      >
        <AuthErrorAlert message={error} />
        <AuthSuccessAlert message={notice} />
        <div className="flex justify-between gap-2">
          <h3 className="font-bold">
            {t(editor.duplicate ? "duplicate" : "edit")} · {editor.item.titleEn}
          </h3>
          <Button
            variant="ghost"
            data-leave-editor=""
            onClick={() => {
              setEditor(null);
              setReloadKey((k) => k + 1);
            }}
          >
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
    );

  return (
    <div className="space-y-4">
      <AuthErrorAlert message={error} />
      <AuthSuccessAlert message={notice} />
      <div className="grid grid-cols-2 items-end gap-3 rounded-lg border border-border bg-surface p-3 shadow-card sm:grid-cols-3 xl:grid-cols-5 [&>label]:min-w-0 [&_select]:truncate">
        {!typesKey && (
          <FilterLabel label={t("colType")}>
            <select
              className={adminSelectClass}
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="">{d("all")}</option>
              {["lesson", "video", "note", "resource", "question", "question_set"].map((key) => (
                <option key={key} value={key}>
                  {key === "question_set" ? d("set") : studio("type." + key)}
                </option>
              ))}
            </select>
          </FilterLabel>
        )}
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
                {c.titleEn ?? c.id} ({tc("classLabel", { grade: c.grade ?? "—" })})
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
                {s === "legacy"
                  ? d("legacy")
                  : s === "changes"
                    ? d("changesFilter")
                    : ts.has(s)
                      ? ts(s)
                      : s}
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
        <FilterLabel label={t("colLanguage")}>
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
            maxLength={200}
            className={adminInputClass}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </FilterLabel>
        <Button
          type="button"
          variant="secondary"
          size="md"
          onClick={() => {
            if (error) {
              setReloadKey((k) => k + 1);
              return;
            }
            setStatus(initialStatus ?? "");
            setSearch(initialSearch ?? "");
            setLanguage("");
            setContributorUid("");
            setKind("");
            setTypeFilter("");
            setCurriculumId(initialCurriculumId ?? "");
            setChapterId(initialChapterId ?? null);
            setTopicId(initialTopicId ?? null);
          }}
        >
          {error ? tc("retry") : d("clear")}
        </Button>
      </div>

      {loading ? (
        <div
          aria-busy="true"
          role="status"
          className="h-36 animate-pulse rounded-2xl bg-surface-muted"
        />
      ) : visibleItems.length === 0 ? (
        <div>
          <p className="text-sm text-muted">{t("empty")}</p>
          {cursor && (
            <Button disabled={loadingMore} onClick={() => void loadMore()}>
              {t("loadMore")}
            </Button>
          )}
        </div>
      ) : (
        <>
          <ul className="divide-y divide-border rounded-xl border border-border bg-surface shadow-card">
            {visibleItems.map((item) => {
              const editable = item.canAuthor && item.status !== "archived";
              const canPublish =
                item.canPublish && editable && !["published", "rejected"].includes(item.status);
              const hasDraft = !!item.hasChanges;
              const live = item.liveRevisionId;
              function open(duplicate = false) {
                void edit(item.id, duplicate).catch((e) => setError(errorText(e)));
              }
              function publish() {
                if (!window.confirm(d("confirm") + "\n" + item.titleEn)) return;
                void act(
                  item.id,
                  async () => {
                    let id = item.id,
                      version = item.version;
                    if (item.status === "unpublished") {
                      const draft = await manageContentDraft(id, "revise", version);
                      id = draft.revisionId;
                      version = (await getContentRevision(id)).revision.version;
                    }
                    await publishRevision(id, version);
                  },
                  t("published"),
                );
              }
              function unpublish(andEdit: boolean) {
                if (!live) return;
                const reason = getReason(d("reason"), d("reasonError"));
                if (reason && window.confirm(d("remove") + "\n" + item.titleEn))
                  void act(
                    item.id,
                    async () => {
                      await unpublishContent(live, reason);
                      if (andEdit) await edit(item.id);
                    },
                    t("unpublished"),
                  );
              }
              function archive() {
                const reason = getReason(d("reason"), d("reasonError"));
                if (
                  !reason ||
                  !window.confirm((live ? d("remove") + "\n" : "") + t("confirmArchive"))
                )
                  return;
                void act(
                  item.id,
                  async () => {
                    if (live) await unpublishContent(live, reason);
                    await archiveContentRevision(item.id, {
                      expectedVersion: item.version,
                      reason,
                    });
                  },
                  t("archived"),
                );
              }
              function release() {
                const reason = getReason(d("reason"), d("reasonError"));
                if (reason)
                  void act(
                    item.id,
                    () =>
                      callBackend("contentModeration", {
                        operation: "release",
                        revisionId: item.id,
                        reason,
                      }),
                    d("released"),
                  );
              }
              return (
                <li
                  key={item.id}
                  className="grid min-w-0 items-start gap-3 p-4 md:grid-cols-[minmax(0,1fr)_auto]"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                      <StatusBadge status={hasDraft ? "published" : item.status} />
                      {hasDraft && item.status !== "draft" && <StatusBadge status={item.status} />}
                      <span>
                        {item.type === "question_set" ? d("set") : studio("type." + item.type)} · r
                        {item.revisionNumber} · {item.language}
                      </span>
                      {item.held && <strong className="text-danger">{d("hold")}</strong>}
                    </div>
                    <h3 className="break-words text-base font-bold text-ink">{item.titleEn}</h3>
                    {hasDraft && <p className="text-sm font-semibold text-brand">{d("changes")}</p>}
                    <p className="break-words text-xs leading-5 text-ink-soft">
                      {breadcrumb(item)}
                    </p>
                    <p className="text-xs text-muted">
                      {t("author")} ·{" "}
                      {authorNames.get(item.contributorUid) ?? item.contributorUid?.slice(0, 8)} ·{" "}
                      {item.updatedAt ? new Date(item.updatedAt).toLocaleString() : "—"}
                    </p>
                    {item.reviewComment && (
                      <p className="break-words text-sm text-warning">{item.reviewComment}</p>
                    )}
                  </div>
                  <div className="flex max-w-full flex-wrap items-start gap-1.5 md:max-w-96 md:justify-end">
                    <Button variant="ghost" size="sm" onClick={() => void openPreview(item)}>
                      {hasDraft ? d("draft") : t("preview")}
                    </Button>
                    {editable && (
                      <Button
                        size="sm"
                        variant="secondary"
                        data-leave-editor=""
                        disabled={acting}
                        onClick={() => open()}
                      >
                        {hasDraft ? d("continue") : tc("edit")}
                      </Button>
                    )}
                    {canPublish && (
                      <Button size="sm" disabled={acting} onClick={publish}>
                        {d(publishLabel(item))}
                      </Button>
                    )}
                    {item.canAuthor && item.status === "archived" && (
                      <Button size="sm" disabled={acting} onClick={() => restore(item, "restore")}>
                        {t("restore")}
                      </Button>
                    )}
                    <details className="group relative text-sm">
                      <summary
                        className="flex min-h-9 cursor-pointer list-none items-center justify-center rounded-lg border border-border px-3 font-bold text-ink hover:bg-brand-soft"
                        aria-label={t("rowActions")}
                      >
                        •••
                      </summary>
                      <fieldset
                        disabled={acting}
                        className="mt-1 flex max-w-64 flex-col items-stretch rounded-lg border border-border bg-surface p-1 shadow-card [&>button]:justify-start [&>button]:text-left"
                      >
                        {hasDraft && live && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => void openPreview({ ...item, id: live })}
                          >
                            {d("live")}
                          </Button>
                        )}
                        {editable && (
                          <Button
                            size="sm"
                            variant="ghost"
                            data-leave-editor=""
                            onClick={() => open()}
                          >
                            {hasDraft ? tc("edit") : d("continue")}
                          </Button>
                        )}
                        {item.canAuthor && !item.held && (
                          <Button
                            size="sm"
                            variant="ghost"
                            data-leave-editor=""
                            onClick={() => open(true)}
                          >
                            {t("duplicate")}
                          </Button>
                        )}
                        {onAddToQuestionSet && item.canAuthor && item.status === "published" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => onAddToQuestionSet(item)}
                          >
                            {t("addToSet")}
                          </Button>
                        )}
                        {editable && item.status === "draft" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              void act(
                                item.id,
                                () => submitContentForReview(item.id),
                                t("submitted"),
                              )
                            }
                          >
                            {t("submit")}
                          </Button>
                        )}
                        {item.canReview && ["submitted", "under_review"].includes(item.status) && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => router.push("/admin/review-publish?section=queue")}
                          >
                            {t("review")}
                          </Button>
                        )}
                        {hasDraft && editable && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              if (window.confirm(d("discardConfirm")))
                                void act(
                                  item.id,
                                  () =>
                                    archiveContentRevision(item.id, {
                                      discard: true,
                                      expectedVersion: item.version,
                                    }),
                                  d("discarded"),
                                );
                            }}
                          >
                            {d("discard")}
                          </Button>
                        )}
                        {live && item.canPublish && (
                          <>
                            <Button size="sm" variant="ghost" onClick={() => unpublish(true)}>
                              {d("unpublishEdit")}
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => unpublish(false)}>
                              {t("unpublish")}
                            </Button>
                          </>
                        )}
                        {editable && (!live || item.canPublish) && (
                          <Button size="sm" variant="ghost" onClick={archive}>
                            {t("archive")}
                          </Button>
                        )}
                        {item.canModerate && item.held && (
                          <Button size="sm" variant="ghost" onClick={release}>
                            {d("release")}
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" onClick={() => void openPreview(item)}>
                          {d("history")}
                        </Button>
                        {item.canModerate && (
                          <Button size="sm" variant="ghost" onClick={() => void openPreview(item)}>
                            {d("events")}
                          </Button>
                        )}
                        {item.canModerate && !item.type.startsWith("question") && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => router.push("/admin/membership")}
                          >
                            {d("access")}
                          </Button>
                        )}
                      </fieldset>
                    </details>
                  </div>
                </li>
              );
            })}
          </ul>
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
            <h3
              id="cms-preview-title"
              className="scroll-mt-20 font-display text-base font-extrabold text-ink"
            >
              {preview.titleEn}
            </h3>
            <StatusBadge status={preview.status} />
          </div>
          <p className="text-xs font-semibold text-muted">
            {breadcrumb(preview)} ·{" "}
            {preview.type === "question_set" ? d("set") : studio("type." + preview.type)} ·{" "}
            {t("colRevision")} {preview.revisionNumber}
          </p>
          {preview.titleHi && (
            <p lang="hi" className="font-bold">
              {preview.titleHi}
            </p>
          )}
          {typeof preview.descriptionHi === "string" && (
            <p lang="hi" className="whitespace-pre-wrap text-sm">
              {preview.descriptionHi}
            </p>
          )}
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
              {typeof preview.statementHi === "string" && <p lang="hi">{preview.statementHi}</p>}
              {Array.isArray(preview.options) && preview.options.length > 0 ? (
                <ul className="list-disc pl-5">
                  {(preview.options as { id?: unknown; labelEn?: unknown; labelHi?: string }[]).map(
                    (o, i) => (
                      <li key={i}>
                        {String(o.labelEn ?? "")}
                        {o.labelHi && <span lang="hi"> · {o.labelHi}</span>}
                      </li>
                    ),
                  )}
                </ul>
              ) : null}
            </div>
          ) : null}
          <LessonBlocks blocks={preview.blocks} />
          {preview.type === "question_set" && <SetPreview items={preview.questionItems} />}

          <h4 className="font-bold text-brand">{d("history")}</h4>
          <ol className="divide-y divide-border text-sm">
            {history.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center gap-2 py-2">
                <strong>r{h.revisionNumber}</strong>
                <StatusBadge status={h.status} />
                <span className="break-words">
                  {h.titleEn} · {h.editedBy?.slice(0, 8)} ·{" "}
                  {h.createdAt && new Date(h.createdAt).toLocaleString()}
                </span>
                {h.publishedAt && (
                  <span>
                    {h.publicationMethod === "direct" ? d("directMethod") : ts("published")} ·{" "}
                    {new Date(h.publishedAt).toLocaleString()} · {h.publishedBy?.slice(0, 8)}
                  </span>
                )}
                {h.changeSummary && <p className="break-words">{h.changeSummary}</p>}
                <Button variant="ghost" size="sm" onClick={() => void openPreview(h)}>
                  {t("preview")}
                </Button>
                {preview.canAuthor &&
                  ["published", "unpublished", "archived"].includes(history[0]?.status) && (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={acting}
                      onClick={() => restore(h, "history")}
                    >
                      {d("previous")}
                    </Button>
                  )}
              </li>
            ))}
          </ol>
          {preview.canModerate && (
            <section className="space-y-2 text-sm">
              <h4 className="font-bold text-brand">{d("events")}</h4>
              {events.map((event, i) => (
                <p key={i} className="break-all">
                  {event.at && new Date(event.at).toLocaleString()} ·{" "}
                  {eventLabel.has(event.action) ? eventLabel(event.action) : event.action} ·{" "}
                  {event.actorUid} · {event.revisionId} {event.reason && " · " + event.reason}
                </p>
              ))}
            </section>
          )}
          <Button type="button" variant="secondary" size="sm" onClick={() => setPreview(null)}>
            {t("closePreview")}
          </Button>
        </section>
      ) : null}
    </div>
  );
}
