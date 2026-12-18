"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { Button, buttonStyles } from "@/components/ui/button";
import { Icon, type IconName } from "@/components/ui/icons";
import { AuthErrorAlert } from "@/components/auth/auth-ui";
import { StatusBadge } from "@/components/cms/shared";
import { cn } from "@/lib/utils";
import { getAdminContext } from "@/services/accounts/admin-service";
import { accountErrorCode } from "@/services/accounts/account-service";
import {
  addSubjectToCurriculum,
  archiveBoard,
  archiveGradeConfig,
  archiveStream,
  archiveSubject,
  associateStreamToClass,
  createGradeConfig,
  listBoards,
  listCurricula,
  listGradeConfigs,
  listStreams,
  listSubjects,
  restoreBoard,
  restoreGradeConfig,
  restoreStream,
  restoreSubject,
  updateBoard,
  updateStream,
  updateSubject,
  type BoardRecord,
  type CurriculumRecord,
  type GradeConfigRecord,
  type StreamRecord,
  type SubjectRecord,
} from "@/services/accounts/curriculum-service";
import { ContentForm } from "@/components/cms/content-form";
import {
  archiveChapter,
  archiveContentRevision,
  archiveTopic,
  createChapter,
  getContentRevision,
  createTopic,
  importContentRows,
  listChapters,
  listContentRevisions,
  listTopics,
  restoreChapter,
  restoreTopic,
  updateChapter,
  updateTopic,
  type ChapterRecord,
  type ContentRevision,
  type TopicRecord,
} from "@/services/cms/cms-service";
import {
  chaptersForSubject,
  collectPages,
  effectiveSubjectIds,
  parseBulkLines,
  parseCurriculumCsv,
  pathKeysFor,
  planSwap,
  slugifyTitle,
  sortChapters,
  uniqueSlug,
  type CurriculumCsvRow,
} from "./curriculum-explorer-utils";

/**
 * Curriculum Explorer (Phase 5J.3 redesign). Full-width expandable folder
 * hierarchy — Board → Class → Stream (only where configured) → Subject →
 * Chapter → Topic — with contextual Add/Edit actions on each row and inline
 * forms directly beneath the parent row. No separate details panel.
 *
 * Data comes only from the existing trusted callables (plus the 5J.3
 * composite `addSubjectToCurriculum` / `associateStreamToClass`). Branch
 * reads are cursor-paginated to exhaustion (bounded) and failures surface
 * per-branch with Retry instead of silently showing an empty branch.
 * Successful creations refetch the affected branch, expand ancestors,
 * highlight + scroll to the new record, and persist expansion locally.
 */

const inputClass =
  "min-h-11 w-full rounded-lg border border-border bg-surface px-2.5 text-sm font-semibold text-ink";
const OPEN_STORAGE_KEY = "gyanichacha-explorer-open-v1";

type NodeKind = "board" | "class" | "stream" | "subject" | "chapter" | "topic" | "content";

interface TreeNode {
  readonly key: string;
  readonly kind: NodeKind;
  readonly label: string;
  readonly sublabel?: string;
  readonly boardId: string;
  readonly grade?: number;
  readonly streamId?: string | null;
  readonly curriculumId?: string;
  readonly subjectId?: string;
  readonly chapterId?: string;
  readonly topicId?: string;
  readonly status?: string | null;
  readonly contentType?: string;
  readonly hasChildren: boolean;
  readonly children: readonly TreeNode[];
}

const KIND_ICON: Record<NodeKind, IconName> = {
  board: "globe",
  class: "book",
  stream: "layers",
  subject: "sparkles",
  chapter: "notebook",
  topic: "reading",
  content: "notebook",
};

/** Ancestor keys for a node (board/class/stream derivable; subject adds itself). */
function ancestorsOf(node: TreeNode): string[] {
  const keys = pathKeysFor(node.key);
  if (node.kind === "subject" || node.kind === "chapter" || node.kind === "topic") {
    const extra: string[] = [`board:${node.boardId}`];
    if (node.grade !== undefined) extra.push(`class:${node.boardId}:${node.grade}`);
    if (node.streamId) extra.push(`stream:${node.boardId}:${node.grade}:${node.streamId}`);
    if (node.kind !== "subject" && node.curriculumId && node.subjectId) {
      extra.push(`subject:${node.curriculumId}:${node.subjectId}`);
    }
    if (node.kind === "topic" && node.chapterId) extra.push(`chapter:${node.chapterId}`);
    return [...extra, ...keys];
  }
  return keys;
}

function useSaveAction() {
  const [busy, setBusy] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const run = async (fn: () => Promise<void>): Promise<boolean> => {
    setBusy(true);
    setErrorText(null);
    try {
      await fn();
      return true;
    } catch (caught) {
      const code = accountErrorCode(caught);
      const message = caught instanceof Error ? caught.message : "";
      const friendly =
        code === "already-exists"
          ? "already-exists"
          : message && message.length < 240
            ? message
            : "save";
      setErrorText(friendly);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, errorText, setErrorText, run };
}

interface Ctx {
  readonly canWrite: boolean;
  readonly boards: readonly BoardRecord[];
  readonly subjects: readonly SubjectRecord[];
  readonly streams: readonly StreamRecord[];
  readonly gradeConfigsByBoard: Record<string, readonly GradeConfigRecord[]>;
  readonly curriculaByBoard: Record<string, readonly CurriculumRecord[]>;
  readonly chaptersByCurriculum: Record<string, readonly ChapterRecord[]>;
  readonly topicsByChapter: Record<string, readonly TopicRecord[]>;
  readonly contentByTopic: Record<string, readonly ContentRevision[]>;
  readonly subjectsById: Map<string, SubjectRecord>;
  readonly streamsById: Map<string, StreamRecord>;
  reloadReference: () => Promise<void>;
  loadBoardData: (boardId: string) => Promise<void>;
  reloadChapters: (curriculumId: string) => Promise<void>;
  loadTopics: (chapterId: string) => Promise<void>;
  loadTopicContent: (topicId: string) => Promise<void>;
  reveal: (key: string, ancestors: readonly string[]) => void;
  notify: (text: string) => void;
  closeForm: () => void;
}

export function CurriculumExplorer({
  initialNode,
  initialBoard,
}: {
  initialNode?: string;
  initialBoard?: string;
}) {
  const t = useTranslations("auth.explorer");
  const tc = useTranslations("auth.curriculum.common");
  const ta = useTranslations("auth.admin");
  const router = useRouter();
  const pathname = usePathname();

  const [canWrite, setCanWrite] = useState(false);
  const [boards, setBoards] = useState<readonly BoardRecord[]>([]);
  const [subjects, setSubjects] = useState<readonly SubjectRecord[]>([]);
  const [streams, setStreams] = useState<readonly StreamRecord[]>([]);
  const [gradeConfigsByBoard, setGradeConfigsByBoard] = useState<Record<string, readonly GradeConfigRecord[]>>({});
  const [curriculaByBoard, setCurriculaByBoard] = useState<Record<string, readonly CurriculumRecord[]>>({});
  const [chaptersByCurriculum, setChaptersByCurriculum] = useState<Record<string, readonly ChapterRecord[]>>({});
  const [topicsByChapter, setTopicsByChapter] = useState<Record<string, readonly TopicRecord[]>>({});
  const [contentByTopic, setContentByTopic] = useState<Record<string, readonly ContentRevision[]>>({});
  const [branchErrors, setBranchErrors] = useState<Record<string, boolean>>({});
  const [rootLoading, setRootLoading] = useState(true);
  const [rootError, setRootError] = useState(false);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [highlightKey, setHighlightKey] = useState<string | null>(null);
  const [openForm, setOpenForm] = useState<string | null>(null);
  const [menuKey, setMenuKey] = useState<string | null>(null);
  const appliedInitial = useRef(false);

  const initialSelection = initialNode ?? (initialBoard ? `board:${initialBoard}` : null);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() =>
    initialSelection ? new Set(pathKeysFor(initialSelection)) : new Set(),
  );
  const [selected, setSelected] = useState<string | null>(initialSelection);

  const subjectsById = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);
  const streamsById = useMemo(() => new Map(streams.map((s) => [s.id, s])), [streams]);

  const setBranchError = useCallback((key: string, on: boolean) => {
    setBranchErrors((prev) => (on ? { ...prev, [key]: true } : { ...prev, [key]: false }));
  }, []);

  const loadRoot = useCallback(async () => {
    setRootLoading(true);
    setRootError(false);
    try {
      const [boardRows, subjectRows, streamRows] = await Promise.all([
        collectPages((cursor) => listBoards({ limit: 50, ...(cursor ? { cursor } : {}) }).then((r) => ({ items: r.boards, nextCursor: r.nextCursor }))),
        collectPages((cursor) => listSubjects({ limit: 50, ...(cursor ? { cursor } : {}) }).then((r) => ({ items: r.subjects, nextCursor: r.nextCursor }))),
        collectPages((cursor) => listStreams({ limit: 50, ...(cursor ? { cursor } : {}) }).then((r) => ({ items: r.streams, nextCursor: r.nextCursor }))),
      ]);
      setBoards(boardRows);
      setSubjects(subjectRows);
      setStreams(streamRows);
    } catch {
      setRootError(true);
    } finally {
      setRootLoading(false);
    }
  }, []);

  const loadBoardData = useCallback(
    async (boardId: string) => {
      try {
        const [configs, curricula] = await Promise.all([
          collectPages((cursor) => listGradeConfigs({ boardId, limit: 50, ...(cursor ? { cursor } : {}) }).then((r) => ({ items: r.gradeConfigs, nextCursor: r.nextCursor }))),
          collectPages((cursor) => listCurricula({ boardId, limit: 50, ...(cursor ? { cursor } : {}) }).then((r) => ({ items: r.curricula, nextCursor: r.nextCursor }))),
        ]);
        setGradeConfigsByBoard((prev) => ({ ...prev, [boardId]: configs }));
        setCurriculaByBoard((prev) => ({ ...prev, [boardId]: curricula }));
        setBranchError(boardId, false);
      } catch {
        setBranchError(boardId, true);
      }
    },
    [setBranchError],
  );

  const reloadChapters = useCallback(
    async (curriculumId: string) => {
      try {
        const items = await collectPages((cursor) => listChapters({ curriculumId, limit: 50, ...(cursor ? { cursor } : {}) }));
        setChaptersByCurriculum((prev) => ({ ...prev, [curriculumId]: items }));
        setBranchError(curriculumId, false);
      } catch {
        setBranchError(curriculumId, true);
      }
    },
    [setBranchError],
  );

  const loadTopics = useCallback(
    async (chapterId: string) => {
      try {
        const items = await collectPages((cursor) => listTopics({ chapterId, limit: 50, ...(cursor ? { cursor } : {}) }));
        setTopicsByChapter((prev) => ({ ...prev, [chapterId]: items }));
        setBranchError(chapterId, false);
      } catch {
        setBranchError(chapterId, true);
      }
    },
    [setBranchError],
  );

  const loadTopicContent = useCallback(async (topicId: string) => {
    try {
      const result = await listContentRevisions({ topicId, limit: 50 });
      setContentByTopic((prev) => ({ ...prev, [topicId]: result.items }));
    } catch {
      setContentByTopic((prev) => ({ ...prev, [topicId]: [] }));
    }
  }, []);

  // Initial root load (inline async pattern used across admin views).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [boardRows, subjectRows, streamRows] = await Promise.all([
          collectPages((cursor) => listBoards({ limit: 50, ...(cursor ? { cursor } : {}) }).then((r) => ({ items: r.boards, nextCursor: r.nextCursor }))),
          collectPages((cursor) => listSubjects({ limit: 50, ...(cursor ? { cursor } : {}) }).then((r) => ({ items: r.subjects, nextCursor: r.nextCursor }))),
          collectPages((cursor) => listStreams({ limit: 50, ...(cursor ? { cursor } : {}) }).then((r) => ({ items: r.streams, nextCursor: r.nextCursor }))),
        ]);
        if (!cancelled) {
          setBoards(boardRows);
          setSubjects(subjectRows);
          setStreams(streamRows);
          setRootError(false);
        }
      } catch {
        if (!cancelled) setRootError(true);
      } finally {
        if (!cancelled) setRootLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const ctx = await getAdminContext();
        if (!cancelled) setCanWrite(ctx.permissions.includes("content.write"));
      } catch {
        if (!cancelled) setCanWrite(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Restore persisted expansion (async IIFE: setState after read).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = window.localStorage.getItem(OPEN_STORAGE_KEY);
        if (raw && !cancelled) {
          const parsed = JSON.parse(raw) as unknown;
          if (Array.isArray(parsed)) {
            setExpanded((prev) => new Set([...prev, ...parsed.filter((v): v is string => typeof v === "string")]));
          }
        }
      } catch {
        // corrupted storage: start collapsed, overwrites on next change
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(OPEN_STORAGE_KEY, JSON.stringify([...expanded]));
    } catch {
      // storage unavailable (private mode): expansion simply won't persist
    }
  }, [expanded]);

  const selectNode = useCallback(
    (key: string | null) => {
      setSelected(key);
      const href = key ? `${pathname}?node=${encodeURIComponent(key)}` : pathname;
      router.replace(href, { scroll: false });
    },
    [pathname, router],
  );

  const reveal = useCallback(
    (key: string, ancestors: readonly string[]) => {
      setExpanded((prev) => new Set([...prev, ...ancestors, ...pathKeysFor(key), key]));
      setHighlightKey(key);
      selectNode(key);
    },
    [selectNode],
  );

  // Scroll the highlighted (newly created / deep-linked) row into view.
  useEffect(() => {
    if (!highlightKey) return;
    const el = document.querySelector(`[data-node-row="${CSS.escape(highlightKey)}"]`);
    el?.scrollIntoView({ block: "center", behavior: "auto" });
  }, [highlightKey, expanded, boards]);

  const ensureLoaded = useCallback(
    (node: TreeNode) => {
      if (node.kind === "board" && !(node.boardId in gradeConfigsByBoard)) void loadBoardData(node.boardId);
      if (node.kind === "subject" && node.curriculumId && !(node.curriculumId in chaptersByCurriculum)) {
        void reloadChapters(node.curriculumId);
      }
      if (node.kind === "chapter" && node.chapterId && !(node.chapterId in topicsByChapter)) {
        void loadTopics(node.chapterId);
      }
      if (node.kind === "topic" && node.topicId && !(node.topicId in contentByTopic)) {
        void loadTopicContent(node.topicId);
      }
    },
    [gradeConfigsByBoard, chaptersByCurriculum, topicsByChapter, contentByTopic, loadBoardData, reloadChapters, loadTopics, loadTopicContent],
  );

  // Restored expansions (localStorage / deep link) must load their branch
  // data on mount — otherwise a refreshed page shows empty branches even
  // though the records exist. Guarded by a requested-keys ref so each
  // branch loads once per mount from this effect.
  const branchRequested = useRef<Set<string>>(new Set());
  useEffect(() => {
    let cancelled = false;
    (async () => {
      for (const key of expanded) {
        if (branchRequested.current.has(key)) continue;
        if (key.startsWith("board:")) {
          const boardId = key.slice("board:".length);
          branchRequested.current.add(key);
          try {
            const [configs, curricula] = await Promise.all([
              collectPages((cursor) => listGradeConfigs({ boardId, limit: 50, ...(cursor ? { cursor } : {}) }).then((r) => ({ items: r.gradeConfigs, nextCursor: r.nextCursor }))),
              collectPages((cursor) => listCurricula({ boardId, limit: 50, ...(cursor ? { cursor } : {}) }).then((r) => ({ items: r.curricula, nextCursor: r.nextCursor }))),
            ]);
            if (cancelled) {
              // Superseded run: release the guard so the next run refetches.
              branchRequested.current.delete(key);
              return;
            }
            setGradeConfigsByBoard((prev) => ({ ...prev, [boardId]: configs }));
            setCurriculaByBoard((prev) => ({ ...prev, [boardId]: curricula }));
            setBranchError(boardId, false);
          } catch {
            branchRequested.current.delete(key);
            if (!cancelled) setBranchError(boardId, true);
          }
        } else if (key.startsWith("subject:")) {
          const curriculumId = key.split(":")[1];
          if (!curriculumId || branchRequested.current.has(curriculumId)) continue;
          branchRequested.current.add(curriculumId);
          try {
            const items = await collectPages((cursor) => listChapters({ curriculumId, limit: 50, ...(cursor ? { cursor } : {}) }));
            if (cancelled) {
              branchRequested.current.delete(curriculumId);
              return;
            }
            setChaptersByCurriculum((prev) => ({ ...prev, [curriculumId]: items }));
            setBranchError(curriculumId, false);
          } catch {
            branchRequested.current.delete(curriculumId);
            if (!cancelled) setBranchError(curriculumId, true);
          }
        } else if (key.startsWith("chapter:")) {
          const chapterId = key.slice("chapter:".length);
          if (branchRequested.current.has(chapterId)) continue;
          branchRequested.current.add(chapterId);
          try {
            const items = await collectPages((cursor) => listTopics({ chapterId, limit: 50, ...(cursor ? { cursor } : {}) }));
            if (cancelled) {
              branchRequested.current.delete(chapterId);
              return;
            }
            setTopicsByChapter((prev) => ({ ...prev, [chapterId]: items }));
            setBranchError(chapterId, false);
          } catch {
            branchRequested.current.delete(chapterId);
            if (!cancelled) setBranchError(chapterId, true);
          }
        } else if (key.startsWith("topic:")) {
          const topicId = key.slice("topic:".length);
          if (branchRequested.current.has(topicId)) continue;
          branchRequested.current.add(topicId);
          try {
            const result = await listContentRevisions({ topicId, limit: 50 });
            if (cancelled) {
              branchRequested.current.delete(topicId);
              return;
            }
            setContentByTopic((prev) => ({ ...prev, [topicId]: result.items }));
          } catch {
            branchRequested.current.delete(topicId);
          }
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expanded, boards]);

  const toggleNode = useCallback(
    (node: TreeNode) => {
      const isOpen = expanded.has(node.key);
      if (!isOpen) ensureLoaded(node);
      selectNode(node.key);
      setExpanded((prev) => {
        const next = new Set(prev);
        if (isOpen) next.delete(node.key);
        else next.add(node.key);
        return next;
      });
    },
    [expanded, ensureLoaded, selectNode],
  );

  // Initial deep-link branch reads.
  useEffect(() => {
    if (appliedInitial.current || rootLoading || boards.length === 0) return;
    appliedInitial.current = true;
    let cancelled = false;
    (async () => {
      const selection = initialNode ?? (initialBoard ? `board:${initialBoard}` : null);
      if (!selection) return;
      const boardId = selection.split(":")[1];
      if (boardId) {
        try {
          const [configs, curricula] = await Promise.all([
            collectPages((cursor) => listGradeConfigs({ boardId, limit: 50, ...(cursor ? { cursor } : {}) }).then((r) => ({ items: r.gradeConfigs, nextCursor: r.nextCursor }))),
            collectPages((cursor) => listCurricula({ boardId, limit: 50, ...(cursor ? { cursor } : {}) }).then((r) => ({ items: r.curricula, nextCursor: r.nextCursor }))),
          ]);
          if (!cancelled) {
            setGradeConfigsByBoard((prev) => ({ ...prev, [boardId]: configs }));
            setCurriculaByBoard((prev) => ({ ...prev, [boardId]: curricula }));
          }
        } catch {
          if (!cancelled) setBranchError(boardId, true);
        }
      }
      const subjectPart = selection.match(/^subject:([^:]+):(.+)$/);
      if (subjectPart?.[1] && !cancelled) {
        try {
          const items = await collectPages((cursor) => listChapters({ curriculumId: subjectPart[1]!, limit: 50, ...(cursor ? { cursor } : {}) }));
          if (!cancelled) setChaptersByCurriculum((prev) => ({ ...prev, [subjectPart[1]!]: items }));
        } catch {
          if (!cancelled) setBranchError(subjectPart[1]!, true);
        }
      }
      const chapterPart = selection.match(/^chapter:(.+)$/);
      if (chapterPart?.[1] && !cancelled) {
        try {
          const items = await collectPages((cursor) => listTopics({ chapterId: chapterPart[1]!, limit: 50, ...(cursor ? { cursor } : {}) }));
          if (!cancelled) setTopicsByChapter((prev) => ({ ...prev, [chapterPart[1]!]: items }));
        } catch {
          if (!cancelled) setBranchError(chapterPart[1]!, true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rootLoading, boards]);

  const tree = useMemo<readonly TreeNode[]>(() => {
    const subjectNode = (curriculum: CurriculumRecord, subjectId: string, siblings: number): TreeNode => {
      const subject = subjectsById.get(subjectId);
      const chapters = chaptersByCurriculum[curriculum.id]
        ? sortChapters(chaptersForSubject(chaptersByCurriculum[curriculum.id]!, curriculum, subjectId))
        : null;
      let loadedTopicCount = 0;
      const chapterNodes: TreeNode[] = (chapters ?? []).map((chapter) => {
        const topics = topicsByChapter[chapter.id];
        if (topics) loadedTopicCount += topics.length;
        const topicNodes: TreeNode[] = (topics ?? []).map((topic) => {
          const content = contentByTopic[topic.id];
          const contentChildren: TreeNode[] = (content ?? []).map((item) => ({
            key: `content:${item.id}`,
            kind: "content" as const,
            label: item.titleEn ?? item.id,
            sublabel: `${item.type} · r${item.revisionNumber}`,
            boardId: curriculum.boardId ?? "",
            grade: curriculum.grade ?? undefined,
            streamId: curriculum.streamId,
            curriculumId: curriculum.id,
            subjectId,
            chapterId: chapter.id,
            topicId: topic.id,
            status: item.status,
            contentType: item.type,
            hasChildren: false,
            children: [],
          }));
          return {
            key: `topic:${topic.id}`,
            kind: "topic" as const,
            label: `${topic.order ?? ""}. ${topic.titleEn ?? topic.id}`.trim(),
            sublabel: content
              ? t("topicContentSummary", {
                  count: content.length,
                  published: content.filter((c) => c.status === "published").length,
                })
              : undefined,
            boardId: curriculum.boardId ?? "",
            grade: curriculum.grade ?? undefined,
            streamId: curriculum.streamId,
            curriculumId: curriculum.id,
            subjectId,
            chapterId: chapter.id,
            topicId: topic.id,
            status: topic.status,
            hasChildren: true,
            children: contentChildren,
          };
        });
        const chapterSublabel =
          topics && topics.length > 0
            ? t("topicCoverageSummary", {
                topics: topics.length,
                withContent: topics.filter((tp) => (contentByTopic[tp.id]?.length ?? 0) > 0).length,
              })
            : undefined;
        return {
          key: `chapter:${chapter.id}`,
          kind: "chapter" as const,
          label: `${chapter.chapterNumber ?? chapter.order ?? ""}. ${chapter.titleEn ?? chapter.id}`.trim(),
          sublabel: chapterSublabel,
          boardId: curriculum.boardId ?? "",
          grade: curriculum.grade ?? undefined,
          streamId: curriculum.streamId,
          curriculumId: curriculum.id,
          subjectId,
          chapterId: chapter.id,
          status: chapter.status,
          hasChildren: true,
          children: topicNodes,
        };
      });
      const subjectParts: string[] = [];
      if (siblings > 1) subjectParts.push(`${curriculum.academicYear ?? ""} · v${curriculum.version ?? ""}`.trim());
      if (chapters) {
        subjectParts.push(
          t("coverageSummary", { chapters: chapters.length, topics: loadedTopicCount }),
        );
      }
      return {
        key: `subject:${curriculum.id}:${subjectId}`,
        kind: "subject",
        label: subject?.nameEn ?? subjectId,
        sublabel: subjectParts.filter(Boolean).join(" · ") || undefined,
        boardId: curriculum.boardId ?? "",
        grade: curriculum.grade ?? undefined,
        streamId: curriculum.streamId,
        curriculumId: curriculum.id,
        subjectId,
        status: subject?.status ?? curriculum.status,
        hasChildren: true,
        children: chapterNodes,
      };
    };

    return boards.map((board) => {
      const configs = gradeConfigsByBoard[board.id];
      const curricula = (curriculaByBoard[board.id] ?? []).filter((c) => c.status !== "archived");
      const grades = Array.from(
        new Set([
          ...(configs ?? []).filter((c) => c.status !== "archived").map((c) => c.grade ?? 0),
          ...curricula.map((c) => c.grade ?? 0),
        ]),
      )
        .filter((g) => g >= 1 && g <= 12)
        .sort((a, b) => a - b);
      const children: TreeNode[] = grades.map((grade) => {
        const config = (configs ?? []).find((c) => c.grade === grade && c.status !== "archived");
        const gradeCurricula = curricula.filter((c) => c.grade === grade);
        const streamIds = Array.from(
          new Set([
            ...(config?.streamIds ?? []),
            ...gradeCurricula.map((c) => c.streamId).filter((s): s is string => Boolean(s)),
          ]),
        );
        const commonSubjects: TreeNode[] = gradeCurricula
          .filter((c) => !c.streamId)
          .flatMap((c) => effectiveSubjectIds(c).map((sid) => subjectNode(c, sid, gradeCurricula.length)));
        const streamNodes: TreeNode[] = streamIds.map((streamId) => {
          const streamCurricula = gradeCurricula.filter((c) => c.streamId === streamId);
          return {
            key: `stream:${board.id}:${grade}:${streamId}`,
            kind: "stream" as const,
            label: streamsById.get(streamId)?.nameEn ?? streamId,
            boardId: board.id,
            grade,
            streamId,
            status: streamsById.get(streamId)?.status,
            hasChildren: true,
            children: streamCurricula.flatMap((c) => effectiveSubjectIds(c).map((sid) => subjectNode(c, sid, streamCurricula.length))),
          };
        });
        return {
          key: `class:${board.id}:${grade}`,
          kind: "class" as const,
          label: config?.labelEn ?? `Class ${grade}`,
          boardId: board.id,
          grade,
          status: config?.status,
          hasChildren: true,
          children: [...commonSubjects, ...streamNodes],
        };
      });
      return {
        key: `board:${board.id}`,
        kind: "board" as const,
        label: board.shortName ?? board.nameEn ?? board.id,
        sublabel: board.nameEn && board.shortName ? board.nameEn : undefined,
        boardId: board.id,
        status: board.status,
        hasChildren: true,
        children,
      };
    });
  }, [boards, gradeConfigsByBoard, curriculaByBoard, chaptersByCurriculum, topicsByChapter, contentByTopic, subjectsById, streamsById, t]);

  const filteredTree = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return tree;
    const prune = (nodes: readonly TreeNode[]): TreeNode[] =>
      nodes.flatMap((node) => {
        const children = prune(node.children);
        const self = `${node.label} ${node.sublabel ?? ""}`.toLowerCase().includes(query);
        return self || children.length > 0 ? [{ ...node, children }] : [];
      });
    return prune(tree);
  }, [tree, search]);

  const ctx: Ctx = {
    canWrite,
    boards,
    subjects,
    streams,
    gradeConfigsByBoard,
    curriculaByBoard,
    chaptersByCurriculum,
    topicsByChapter,
    contentByTopic,
    subjectsById,
    streamsById,
    reloadReference: loadRoot,
    loadBoardData,
    reloadChapters,
    loadTopics,
    loadTopicContent,
    reveal,
    notify: (text) => setNotice(text),
    closeForm: () => setOpenForm(null),
  };

  async function expandAll() {
    const keys = new Set<string>(expanded);
    const collect = (nodes: readonly TreeNode[]) => {
      for (const node of nodes) {
        if (node.hasChildren) keys.add(node.key);
        collect(node.children);
      }
    };
    collect(tree);
    for (const board of boards) {
      if (!(board.id in gradeConfigsByBoard)) await loadBoardData(board.id);
    }
    const curriculumIds = new Set<string>();
    for (const list of Object.values(curriculaByBoard)) {
      for (const c of list) if (c.status !== "archived") curriculumIds.add(c.id);
    }
    await Promise.all(
      [...curriculumIds].filter((id) => !(id in chaptersByCurriculum)).map((id) => reloadChapters(id)),
    );
    setExpanded(keys);
  }

  function handleTreeKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const target = (event.target as HTMLElement).closest<HTMLElement>("[data-node-row-label]");
    if (!target) return;
    const rows = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("[data-node-row-label]"));
    const index = rows.indexOf(target);
    if (index === -1) return;
    if (event.key === "ArrowDown" && rows[index + 1]) {
      event.preventDefault();
      rows[index + 1]!.focus();
    } else if (event.key === "ArrowUp" && rows[index - 1]) {
      event.preventDefault();
      rows[index - 1]!.focus();
    } else if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      const key = target.dataset.nodeRowLabel;
      const node = key ? findNode(tree, key) : null;
      if (!node) return;
      if (event.key === "ArrowRight" && !expanded.has(node.key)) toggleNode(node);
      if (event.key === "ArrowLeft" && expanded.has(node.key)) toggleNode(node);
    }
  }

  function findNode(nodes: readonly TreeNode[], key: string): TreeNode | null {
    for (const node of nodes) {
      if (node.key === key) return node;
      const found = findNode(node.children, key);
      if (found) return found;
    }
    return null;
  }

  if (rootLoading) {
    return (
      <div aria-busy="true" role="status" className="space-y-3">
        <p className="text-sm font-semibold text-muted">{t("loading")}</p>
        <div className="h-64 animate-pulse rounded-2xl bg-surface-muted" />
      </div>
    );
  }

  if (rootError) {
    return (
      <div className="space-y-3">
        <AuthErrorAlert message={t("loadError")} />
        <Button type="button" variant="secondary" size="md" onClick={() => void loadRoot()}>
          {tc("retry")}
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-xl font-extrabold text-ink">{t("title")}</h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-muted">{t("intro")}</p>
        </div>
        <Link href="/admin/classes" className={buttonStyles({variant:"secondary",size:"sm"})}>{ta("nav.classesPage")}</Link>
        <Link href="/admin/boards" className={buttonStyles({ variant: "secondary", size: "sm" })}>
          {ta("nav.boardsPage")}
        </Link>
      </div>
      {canWrite === false ? (
        <p className="rounded-xl border border-border bg-surface px-4 py-3 text-xs leading-5 text-muted">
          {t("readOnlyNotice")}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="flex items-center justify-between gap-3 rounded-xl border border-success/40 bg-success-soft px-4 py-3 text-sm font-semibold text-success">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label={tc("cancel")} className="shrink-0 rounded-md px-1 font-bold">×</button>
        </p>
      ) : null}

      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-0 flex-1 text-xs font-bold text-ink-soft sm:max-w-sm">
          {t("searchLabel")}
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={cn(inputClass, "mt-1 font-normal")}
            placeholder={t("searchPlaceholder")}
          />
        </label>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => void expandAll()}>{t("expandAll")}</Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setExpanded(new Set())}>{t("collapseAll")}</Button>
        </div>
      </div>
      {search.trim() ? <p className="text-xs text-muted">{t("searchLoadedHint")}</p> : null}

      <section aria-label={t("treeLabel")} className="rounded-2xl border border-border bg-surface p-2 sm:p-3">
        <div role="tree" aria-label={t("treeLabel")} onKeyDown={handleTreeKeyDown}>
          {filteredTree.length === 0 ? (
            <p className="px-2 py-4 text-sm text-muted">{search ? t("noMatches") : t("emptyBoards")}</p>
          ) : (
            <ul className="space-y-0.5">
              {filteredTree.map((node) => (
                <ExplorerRow
                  key={node.key}
                  node={node}
                  depth={0}
                  ctx={ctx}
                  expanded={expanded}
                  selected={selected}
                  highlightKey={highlightKey}
                  openForm={openForm}
                  setOpenForm={setOpenForm}
                  menuKey={menuKey}
                  setMenuKey={setMenuKey}
                  branchErrors={branchErrors}
                  forceOpen={search.trim().length > 0}
                  onToggle={toggleNode}
                  onSelect={selectNode}
                />
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

// ---------------- Row ----------------

interface RowProps {
  readonly node: TreeNode;
  readonly depth: number;
  readonly ctx: Ctx;
  readonly expanded: ReadonlySet<string>;
  readonly selected: string | null;
  readonly highlightKey: string | null;
  readonly openForm: string | null;
  readonly setOpenForm: (key: string | null) => void;
  readonly menuKey: string | null;
  readonly setMenuKey: (key: string | null) => void;
  readonly branchErrors: Record<string, boolean>;
  readonly forceOpen: boolean;
  readonly onToggle: (node: TreeNode) => void;
  readonly onSelect: (key: string) => void;
}

function ExplorerRow(props: RowProps) {
  const { node, depth, ctx } = props;
  const t = useTranslations("auth.explorer");
  const tc = useTranslations("auth.curriculum.common");
  const isOpen = props.forceOpen || props.expanded.has(node.key);
  const isSelected = props.selected === node.key;
  const isHighlighted = props.highlightKey === node.key;
  const menuOpen = props.menuKey === node.key;
  const branchErrorKey =
    node.kind === "board" ? node.boardId : node.kind === "subject" ? node.curriculumId : node.kind === "chapter" ? node.chapterId : null;
  const branchError = branchErrorKey ? props.branchErrors[branchErrorKey] : false;

  const grade = node.grade ?? 0;
  const canAddSubjectToClass = node.kind === "class" && grade < 11;
  const canAddStream = node.kind === "class" && grade >= 11;

  const retryBranch = () => {
    if (node.kind === "board") void ctx.loadBoardData(node.boardId);
    if (node.kind === "subject" && node.curriculumId) void ctx.reloadChapters(node.curriculumId);
    if (node.kind === "chapter" && node.chapterId) void ctx.loadTopics(node.chapterId);
  };

  const form = props.openForm;

  return (
    <li>
      <div
        data-node-row={node.key}
        className={cn(
          "group flex items-center gap-1 rounded-md pr-1",
          depth > 0 && "border-l border-border/80",
          isSelected ? "bg-brand-soft" : "hover:bg-surface-muted",
          isHighlighted && "ring-2 ring-brand ring-offset-1",
        )}
        style={{ marginLeft: depth * 18 }}
      >
        {node.hasChildren ? (
          <button
            type="button"
            aria-expanded={isOpen}
            aria-label={isOpen ? t("collapseNode", { label: node.label }) : t("expandNode", { label: node.label })}
            onClick={() => props.onToggle(node)}
            className="grid size-8 shrink-0 place-items-center rounded-md text-muted hover:text-ink"
          >
            <Icon name="chevron-right" size={15} className={isOpen ? "rotate-90" : ""} />
          </button>
        ) : (
          <span className="size-8 shrink-0" aria-hidden="true" />
        )}
        <button
          type="button"
          data-node-row-label={node.key}
          aria-current={isSelected ? "true" : undefined}
          onClick={() => (node.hasChildren ? props.onToggle(node) : props.onSelect(node.key))}
          className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-lg px-1 py-1 text-left"
        >
          <Icon name={KIND_ICON[node.kind]} size={17} className={isSelected ? "shrink-0 text-brand" : "shrink-0 text-muted"} />
          <span className="min-w-0 flex-1">
            <span className={cn("block truncate text-[13px] font-semibold", isSelected ? "text-brand-strong" : "text-ink")}>{node.label}</span>
            {node.sublabel ? <span className="block truncate text-[11px] font-normal text-muted">{node.sublabel}</span> : null}
          </span>
        </button>
        {node.status ? (
          <span className="hidden shrink-0 sm:block">
            <StatusBadge status={node.status} />
          </span>
        ) : null}

        {ctx.canWrite ? (
          <span className="flex shrink-0 items-center gap-1">
            {node.kind === "board" ? (
              <RowAddButton label={`+ ${t("addClassTitle")}`} active={form === `add-class:${node.key}`} onClick={() => props.setOpenForm(form === `add-class:${node.key}` ? null : `add-class:${node.key}`)} />
            ) : null}
            {canAddSubjectToClass || (node.kind === "stream" && grade >= 11) ? (
              <RowAddButton label={`+ ${t("addSubject")}`} active={form === `add-subject:${node.key}`} onClick={() => props.setOpenForm(form === `add-subject:${node.key}` ? null : `add-subject:${node.key}`)} />
            ) : null}
            {canAddStream ? (
              <RowAddButton label={`+ ${t("addStream")}`} active={form === `add-stream:${node.key}`} onClick={() => props.setOpenForm(form === `add-stream:${node.key}` ? null : `add-stream:${node.key}`)} />
            ) : null}
            {node.kind === "subject" ? (
              <RowAddButton label={`+ ${t("addChapter")}`} active={form === `add-chapter:${node.key}`} onClick={() => props.setOpenForm(form === `add-chapter:${node.key}` ? null : `add-chapter:${node.key}`)} />
            ) : null}
            {node.kind === "chapter" ? (
              <RowAddButton label={`+ ${t("addTopic")}`} active={form === `add-topic:${node.key}`} onClick={() => props.setOpenForm(form === `add-topic:${node.key}` ? null : `add-topic:${node.key}`)} />
            ) : null}
            {node.kind === "topic" ? (
              <RowAddButton label={`+ ${t("addContent")}`} active={form === `add-content:${node.key}`} onClick={() => props.setOpenForm(form === `add-content:${node.key}` ? null : `add-content:${node.key}`)} />
            ) : null}
            <span className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label={t("moreActions", { label: node.label })}
                onClick={() => props.setMenuKey(menuOpen ? null : node.key)}
                className="grid size-8 place-items-center rounded-md font-extrabold text-muted hover:bg-surface-muted hover:text-ink"
              >
                ⋯
              </button>
              {menuOpen ? (
                <RowMenu node={node} ctx={ctx} onClose={() => props.setMenuKey(null)} onOpenForm={(key) => { props.setMenuKey(null); props.setOpenForm(key); }} />
              ) : null}
            </span>
          </span>
        ) : null}
      </div>

      {/* Inline creation / edit forms directly beneath this row */}
      <div style={{ marginLeft: depth * 18 + 32 }}>
        {form === `add-class:${node.key}` && node.kind === "board" ? <AddClassForm node={node} ctx={ctx} /> : null}
        {form === `add-stream:${node.key}` && node.kind === "class" ? <AddStreamForm node={node} ctx={ctx} /> : null}
        {form === `add-subject:${node.key}` && (node.kind === "class" || node.kind === "stream") ? <AddSubjectForm node={node} ctx={ctx} /> : null}
        {form === `add-chapter:${node.key}` && node.kind === "subject" ? <AddChapterForm node={node} ctx={ctx} /> : null}
        {form === `add-topic:${node.key}` && node.kind === "chapter" ? <AddTopicForm node={node} ctx={ctx} /> : null}
        {form === `edit:${node.key}` ? <EditForm node={node} ctx={ctx} /> : null}
        {form === `bulk:${node.key}` && node.kind === "subject" ? <BulkChaptersPanel node={node} ctx={ctx} /> : null}
        {form === `bulk:${node.key}` && node.kind === "chapter" ? <BulkTopicsPanel node={node} ctx={ctx} /> : null}
        {form === `csv:${node.key}` && node.kind === "subject" ? <CsvImportPanel node={node} ctx={ctx} /> : null}
        {form === `content:${node.key}` && node.kind === "topic" ? <TopicContentPanel node={node} ctx={ctx} /> : null}
        {form === `add-content:${node.key}` && node.kind === "topic" ? <AddContentPanel node={node} ctx={ctx} /> : null}
        {form === `edit-content:${node.key}` && node.kind === "content" ? <EditContentPanel node={node} ctx={ctx} /> : null}
      </div>

      {isOpen && branchError ? (
        <div className="flex flex-wrap items-center gap-2 py-1" style={{ marginLeft: depth * 18 + 36 }}>
          <span role="alert" className="text-xs font-semibold text-danger">{t("branchLoadError")}</span>
          <Button type="button" variant="secondary" size="sm" onClick={retryBranch}>{tc("retry")}</Button>
        </div>
      ) : null}

      {isOpen && node.children.length > 0 ? (
        <ul role="group" className="mt-0.5 space-y-0.5">
          {node.children.map((child) => (
            <ExplorerRow key={child.key} {...props} node={child} depth={depth + 1} />
          ))}
        </ul>
      ) : null}
      {isOpen && node.hasChildren && node.children.length === 0 && !branchError ? (
        <p className="py-1 text-xs text-muted" style={{ marginLeft: depth * 18 + 36 }}>{t("noChildren")}</p>
      ) : null}
    </li>
  );
}

function RowAddButton({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "min-h-8 rounded-full px-2.5 text-xs font-extrabold",
        active ? "bg-brand text-on-brand" : "text-brand hover:bg-brand/10",
      )}
    >
      {label}
    </button>
  );
}

function RowMenu({
  node,
  ctx,
  onClose,
  onOpenForm,
}: {
  node: TreeNode;
  ctx: Ctx;
  onClose: () => void;
  onOpenForm: (key: string) => void;
}) {
  const t = useTranslations("auth.explorer");
  const tc = useTranslations("auth.curriculum.common");
  const action = useSaveAction();
  const [confirmingArchive, setConfirmingArchive] = useState(false);
  const itemClass =
    "flex min-h-9 w-full items-center rounded-md px-2.5 text-left text-sm font-semibold text-ink hover:bg-surface-muted disabled:opacity-50";

  async function move(direction: "up" | "down") {
    const ok = await action.run(async () => {
      if (node.kind === "chapter" && node.chapterId && node.curriculumId && node.subjectId) {
        const curriculum = (ctx.curriculaByBoard[node.boardId] ?? []).find((c) => c.id === node.curriculumId);
        if (!curriculum) throw new Error("Curriculum not found.");
        const siblings = sortChapters(chaptersForSubject(ctx.chaptersByCurriculum[node.curriculumId] ?? [], curriculum, node.subjectId));
        const index = siblings.findIndex((c) => c.id === node.chapterId);
        const plan = planSwap(siblings.map((c) => ({ id: c.id, number: c.chapterNumber ?? c.order ?? 0 })), index, direction);
        if (!plan) return;
        for (const update of plan.updates) await updateChapter({ id: update.id, chapterNumber: update.value });
        await ctx.reloadChapters(node.curriculumId);
      } else if (node.kind === "topic" && node.topicId && node.chapterId) {
        const siblings = sortTopics(ctx.topicsByChapter[node.chapterId] ?? []);
        const index = siblings.findIndex((tp) => tp.id === node.topicId);
        const plan = planSwap(siblings.map((tp) => ({ id: tp.id, number: tp.order ?? 0 })), index, direction);
        if (!plan) return;
        for (const update of plan.updates) await updateTopic({ id: update.id, order: update.value });
        await ctx.loadTopics(node.chapterId);
      }
    });
    if (ok) onClose();
  }

  async function archiveOrRestore() {
    const ok = await action.run(async () => {
      const archived = node.status === "archived";
      if (node.kind === "board") {
        if (archived) await restoreBoard(node.boardId);
        else await archiveBoard(node.boardId);
        await ctx.reloadReference();
      } else if (node.kind === "class") {
        const config = (ctx.gradeConfigsByBoard[node.boardId] ?? []).find((c) => c.grade === node.grade);
        if (!config) throw new Error("No class configuration to archive.");
        if (archived) await restoreGradeConfig(config.id);
        else await archiveGradeConfig(config.id);
        await ctx.loadBoardData(node.boardId);
      } else if (node.kind === "stream" && node.streamId) {
        if (archived) await restoreStream(node.streamId);
        else await archiveStream(node.streamId);
        await ctx.reloadReference();
        await ctx.loadBoardData(node.boardId);
      } else if (node.kind === "subject" && node.subjectId) {
        if (archived) await restoreSubject(node.subjectId);
        else await archiveSubject(node.subjectId);
        await ctx.reloadReference();
        await ctx.loadBoardData(node.boardId);
      } else if (node.kind === "chapter" && node.chapterId) {
        if (archived) await restoreChapter(node.chapterId);
        else await archiveChapter(node.chapterId);
        if (node.curriculumId) await ctx.reloadChapters(node.curriculumId);
      } else if (node.kind === "topic" && node.topicId) {
        if (archived) await restoreTopic(node.topicId);
        else await archiveTopic(node.topicId);
        if (node.chapterId) await ctx.loadTopics(node.chapterId);
      } else if (node.kind === "content") {
        const revisionId = node.key.slice("content:".length);
        await archiveContentRevision(revisionId);
        if (node.topicId) await ctx.loadTopicContent(node.topicId);
      }
      if (node.kind === "subject" && node.curriculumId) await ctx.reloadChapters(node.curriculumId);
    });
    if (ok) {
      onClose();
      ctx.notify(t("updatedOk", { label: node.label }));
    }
  }

  return (
    <div
      role="menu"
      className="absolute right-0 z-30 mt-1 w-52 rounded-xl border border-border bg-surface p-1.5 shadow-lg"
    >
      <div className="space-y-0.5">
        {node.kind === "class" ? (
          (node.grade ?? 0) >= 11 ? (
            <button type="button" role="menuitem" className={itemClass} onClick={() => onOpenForm(`add-stream:${node.key}`)}>{t("addStream")}</button>
          ) : null
        ) : node.kind === "content" ? (
          <button type="button" role="menuitem" className={itemClass} onClick={() => onOpenForm(`edit-content:${node.key}`)}>{t("editContent")}</button>
        ) : (
          <button type="button" role="menuitem" className={itemClass} onClick={() => onOpenForm(`edit:${node.key}`)}>
            {node.kind === "board" ? t("editBoard") : node.kind === "chapter" ? t("editChapter") : node.kind === "topic" ? t("editTopic") : node.kind === "subject" ? t("editSubject") : t("editStream")}
          </button>
        )}
        {node.kind === "topic" ? (
          <Link
            role="menuitem"
            href={`/admin/content-studio?curriculumId=${encodeURIComponent(node.curriculumId ?? "")}&chapterId=${encodeURIComponent(node.chapterId ?? "")}&topicId=${encodeURIComponent(node.topicId ?? "")}`}
            className={itemClass}
            onClick={onClose}
          >
            {t("openInStudio")}
          </Link>
        ) : null}
        {node.kind === "chapter" || node.kind === "topic" ? (
          <>
            <button type="button" role="menuitem" className={itemClass} disabled={action.busy} onClick={() => void move("up")}>{t("moveUp", { label: node.label })}</button>
            <button type="button" role="menuitem" className={itemClass} disabled={action.busy} onClick={() => void move("down")}>{t("moveDown", { label: node.label })}</button>
          </>
        ) : null}
        {node.kind === "subject" ? (
          <>
            <button type="button" role="menuitem" className={itemClass} onClick={() => onOpenForm(`bulk:${node.key}`)}>{t("bulkChaptersTitle")}</button>
            <button type="button" role="menuitem" className={itemClass} onClick={() => onOpenForm(`csv:${node.key}`)}>{t("csvImportTitle")}</button>
          </>
        ) : null}
        {node.kind === "chapter" ? (
          <button type="button" role="menuitem" className={itemClass} onClick={() => onOpenForm(`bulk:${node.key}`)}>{t("bulkTopicsTitle")}</button>
        ) : null}
        {node.kind === "topic" ? (
          <button type="button" role="menuitem" className={itemClass} onClick={() => onOpenForm(`content:${node.key}`)}>{t("viewContent")}</button>
        ) : null}
        {confirmingArchive ? (
          <span className="flex flex-wrap items-center gap-2 px-2 py-1">
            <span className="text-xs font-bold text-warning">{t("confirmArchivePrompt")}</span>
            <Button type="button" variant="accent" size="sm" disabled={action.busy} onClick={() => void archiveOrRestore()}>{tc("archive")}</Button>
            <Button type="button" variant="ghost" size="sm" disabled={action.busy} onClick={() => setConfirmingArchive(false)}>{tc("cancel")}</Button>
          </span>
        ) : node.status === "archived" ? (
          <button type="button" role="menuitem" className={itemClass} disabled={action.busy} onClick={() => void archiveOrRestore()}>{tc("restore")}</button>
        ) : (
          <button type="button" role="menuitem" className={itemClass} disabled={action.busy} onClick={() => setConfirmingArchive(true)}>{tc("archive")}</button>
        )}
      </div>
      {action.errorText ? <p role="alert" className="px-2 py-1 text-xs font-semibold text-danger">{friendlyError(action.errorText, t as ExplorerTranslator)}</p> : null}
    </div>
  );
}

type ExplorerTranslator = (key: string, values?: Record<string, unknown>) => string;

function friendlyError(errorText: string, t: ExplorerTranslator): string {
  if (errorText === "already-exists") return t("duplicateRecord");
  if (errorText === "save") return t("saveFailed");
  return errorText;
}

function FormShell({
  title,
  action,
  children,
  onSubmit,
}: {
  title: string;
  action: ReturnType<typeof useSaveAction>;
  children: ReactNode;
  onSubmit: (e: FormEvent) => void;
}) {
  const t = useTranslations("auth.explorer");
  return (
    <form onSubmit={onSubmit} className="my-2 space-y-3 rounded-xl border border-border bg-surface-muted/40 p-3">
      <h4 className="font-display text-sm font-extrabold text-ink">{title}</h4>
      {children}
      {action.errorText ? (
        <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-xs font-semibold text-danger">
          {friendlyError(action.errorText, t as ExplorerTranslator)}
        </p>
      ) : null}
    </form>
  );
}

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block text-sm font-bold text-ink">
      {label}
      <span className="mt-1.5 block">{children}</span>
      {hint ? <span className="mt-1 block text-xs font-normal text-muted">{hint}</span> : null}
    </label>
  );
}

// ---------------- Creation forms ----------------

function AddClassForm({ node, ctx }: { node: TreeNode; ctx: Ctx }) {
  const t = useTranslations("auth.explorer");
  const action = useSaveAction();
  const existing = new Set((ctx.gradeConfigsByBoard[node.boardId] ?? []).map((c) => c.grade));
  const suggested = Array.from({ length: 12 }, (_, i) => i + 1).find((g) => !existing.has(g)) ?? 6;
  const [grade, setGrade] = useState(String(suggested));
  const [displayOrder, setDisplayOrder] = useState(String(suggested));

  async function submit(event: FormEvent) {
    event.preventDefault();
    const gradeNum = Number(grade);
    const ok = await action.run(async () => {
      await createGradeConfig({
        boardId: node.boardId,
        grade: gradeNum,
        displayOrder: Number(displayOrder) || gradeNum,
        streamIds: [],
      });
      await ctx.loadBoardData(node.boardId);
    });
    if (ok) {
      ctx.closeForm();
      ctx.reveal(`class:${node.boardId}:${gradeNum}`, [`board:${node.boardId}`]);
      ctx.notify(t("createdOk", { label: `Class ${gradeNum}` }));
    }
  }

  return (
    <FormShell title={t("addClassTitle")} action={action} onSubmit={submit}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("gradeLabel")}>
          <select
            className={inputClass}
            value={grade}
            onChange={(e) => { setGrade(e.target.value); setDisplayOrder(e.target.value); }}
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((g) => (
              <option key={g} value={g}>Class {g}{existing.has(g) ? " · ✓" : ""}</option>
            ))}
          </select>
          {existing.has(Number(grade)) ? <span className="mt-1 block text-xs font-normal text-warning">{t("classExistsHint")}</span> : null}
        </Field>
      </div>
      <details>
        <summary className="cursor-pointer text-sm font-bold text-ink">{t("advancedSettings")}</summary>
        <div className="mt-2 max-w-xs">
          <Field label={t("displayOrderLabel")}>
            <input className={inputClass} type="number" min={0} max={1000} value={displayOrder} onChange={(e) => setDisplayOrder(e.target.value)} />
          </Field>
        </div>
      </details>
      <p className="text-xs text-muted">{t("streamForClassHint")}</p>
      <Button type="submit" size="sm" disabled={action.busy}>{action.busy ? t("saving") : t("addClass")}</Button>
    </FormShell>
  );
}

function AddStreamForm({ node, ctx }: { node: TreeNode; ctx: Ctx }) {
  const t = useTranslations("auth.explorer");
  const action = useSaveAction();
  const associated = new Set(
    (ctx.gradeConfigsByBoard[node.boardId] ?? []).find((c) => c.grade === node.grade)?.streamIds ?? [],
  );
  const available = ctx.streams.filter((s) => s.status !== "archived" && !associated.has(s.id));
  const [existingId, setExistingId] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [nameHi, setNameHi] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    const ok = await action.run(async () => {
      const result = existingId
        ? await associateStreamToClass({ boardId: node.boardId, grade: node.grade ?? 0, streamId: existingId })
        : await associateStreamToClass({ boardId: node.boardId, grade: node.grade ?? 0, streamNameEn: nameEn.trim(), ...(nameHi.trim() ? { streamNameHi: nameHi.trim() } : {}) });
      await ctx.reloadReference();
      await ctx.loadBoardData(node.boardId);
      ctx.closeForm();
      ctx.reveal(
        `stream:${node.boardId}:${node.grade}:${result.streamId}`,
        [`board:${node.boardId}`, `class:${node.boardId}:${node.grade}`],
      );
      ctx.notify(t("createdOk", { label: result.streamId }));
    });
    void ok;
  }

  return (
    <FormShell title={t("addStream")} action={action} onSubmit={submit}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("existingStream")}>
          <select className={inputClass} value={existingId} onChange={(e) => setExistingId(e.target.value)}>
            <option value="">{t("newStreamName")}…</option>
            {available.map((s) => (
              <option key={s.id} value={s.id}>{s.nameEn ?? s.id}</option>
            ))}
          </select>
        </Field>
        {!existingId ? (
          <Field label={t("newStreamName")}>
            <input className={inputClass} required={!existingId} value={nameEn} onChange={(e) => setNameEn(e.target.value)} placeholder={t("streamNamePlaceholder")} />
          </Field>
        ) : null}
      </div>
      {!existingId ? (
        <details>
          <summary className="cursor-pointer text-sm font-bold text-ink">{t("advancedSettings")}</summary>
          <div className="mt-2 max-w-xs">
            <Field label={t("nameHiLabel")} hint={t("titleHiHint")}>
              <input className={inputClass} value={nameHi} onChange={(e) => setNameHi(e.target.value)} />
            </Field>
          </div>
        </details>
      ) : null}
      <Button type="submit" size="sm" disabled={action.busy || (!existingId && !nameEn.trim())}>
        {action.busy ? t("saving") : t("addStream")}
      </Button>
    </FormShell>
  );
}

function AddSubjectForm({ node, ctx }: { node: TreeNode; ctx: Ctx }) {
  const t = useTranslations("auth.explorer");
  const action = useSaveAction();
  const [nameEn, setNameEn] = useState("");
  const [nameHi, setNameHi] = useState("");
  const [reuseId, setReuseId] = useState<string | null>(null);
  const [year, setYear] = useState("");
  const [version, setVersion] = useState("");

  const equivalent = useMemo(() => {
    const wanted = nameEn.trim().toLowerCase();
    if (!wanted || reuseId) return null;
    return (
      ctx.subjects.find(
        (s) => s.status !== "archived" && (s.nameEn ?? "").trim().toLowerCase() === wanted,
      ) ?? null
    );
  }, [nameEn, reuseId, ctx.subjects]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const ok = await action.run(async () => {
      const result = reuseId
        ? await addSubjectToCurriculum({
            boardId: node.boardId,
            grade: node.grade ?? 0,
            streamId: node.streamId ?? null,
            existingSubjectId: reuseId,
          })
        : await addSubjectToCurriculum({
            boardId: node.boardId,
            grade: node.grade ?? 0,
            streamId: node.streamId ?? null,
            subjectNameEn: nameEn.trim(),
            ...(nameHi.trim() ? { subjectNameHi: nameHi.trim() } : {}),
            ...(year.trim() ? { academicYear: year.trim() } : {}),
            ...(version.trim() ? { version: version.trim() } : {}),
          });
      await ctx.reloadReference();
      await ctx.loadBoardData(node.boardId);
      ctx.closeForm();
      ctx.reveal(`subject:${result.curriculumId}:${result.subjectId}`, ancestorsOf(node));
      ctx.notify(
        t("createdOk", {
          label: reuseId
            ? (ctx.subjectsById.get(result.subjectId)?.nameEn ?? result.subjectId)
            : nameEn.trim() || result.subjectId,
        }),
      );
    });
    void ok;
  }

  return (
    <FormShell title={t("addSubject")} action={action} onSubmit={submit}>
      {reuseId ? (
        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
          <span className="rounded-full bg-brand/10 px-3 py-1">
            {ctx.subjectsById.get(reuseId)?.nameEn ?? reuseId}
          </span>
          <button type="button" className="text-xs font-bold text-brand hover:underline" onClick={() => setReuseId(null)}>
            {t("removeReuse")}
          </button>
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("subjectNameEn")}>
            <input className={inputClass} required value={nameEn} onChange={(e) => setNameEn(e.target.value)} placeholder={t("subjectNamePlaceholder")} />
          </Field>
        </div>
      )}
      {equivalent ? (
        <p className="flex flex-wrap items-center gap-2 rounded-lg bg-warning-soft px-3 py-2 text-xs font-semibold text-warning" role="status">
          <span>{t("existingSubjectFound")}</span>
          <Button type="button" variant="secondary" size="sm" onClick={() => setReuseId(equivalent.id)}>
            {t("useExistingSubject", { label: equivalent.nameEn ?? equivalent.id })}
          </Button>
        </p>
      ) : null}
      <details>
        <summary className="cursor-pointer text-sm font-bold text-ink">{t("advancedSettings")}</summary>
        <div className="mt-2 grid gap-3 sm:grid-cols-3">
          {!reuseId ? (
            <Field label={t("subjectNameHi")} hint={t("titleHiHint")}>
              <input className={inputClass} value={nameHi} onChange={(e) => setNameHi(e.target.value)} />
            </Field>
          ) : null}
          <Field label={t("academicYearLabel")} hint={t("titleHiHint")}>
            <input className={inputClass} value={year} onChange={(e) => setYear(e.target.value)} placeholder="2026-2027" />
          </Field>
          <Field label={t("versionLabel")}>
            <input className={inputClass} value={version} onChange={(e) => setVersion(e.target.value)} placeholder="1" />
          </Field>
        </div>
      </details>
      <Button type="submit" size="sm" disabled={action.busy || (!reuseId && !nameEn.trim())}>
        {action.busy ? t("saving") : reuseId ? t("addExistingSubject") : t("createAndAddSubject")}
      </Button>
    </FormShell>
  );
}

function AddChapterForm({ node, ctx }: { node: TreeNode; ctx: Ctx }) {
  const t = useTranslations("auth.explorer");
  const action = useSaveAction();
  const curriculum = (ctx.curriculaByBoard[node.boardId] ?? []).find((c) => c.id === node.curriculumId);
  const existing = curriculum && node.curriculumId && node.subjectId
    ? sortChapters(chaptersForSubject(ctx.chaptersByCurriculum[node.curriculumId] ?? [], curriculum, node.subjectId))
    : [];
  const nextNumber = existing.reduce((max, c) => Math.max(max, c.chapterNumber ?? c.order ?? 0), 0) + 1;
  const [titleEn, setTitleEn] = useState("");
  const [titleHi, setTitleHi] = useState("");
  const [descriptionEn, setDescriptionEn] = useState("");
  const [chapterNumber, setChapterNumber] = useState(String(nextNumber));

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!curriculum || !node.curriculumId || !node.subjectId) return;
    const taken = new Set(existing.map((c) => c.code));
    const ok = await action.run(async () => {
      const created = await createChapter({
        code: uniqueSlug(slugifyTitle(titleEn), taken),
        curriculumId: node.curriculumId,
        subjectId: node.subjectId,
        titleEn: titleEn.trim(),
        titleHi: titleHi.trim() || titleEn.trim(),
        chapterNumber: Number(chapterNumber),
        ...(descriptionEn.trim() ? { descriptionEn: descriptionEn.trim() } : {}),
      });
      await ctx.reloadChapters(node.curriculumId!);
      ctx.closeForm();
      ctx.reveal(`chapter:${created.id}`, ancestorsOf(node));
      ctx.notify(t("createdOk", { label: titleEn.trim() }));
    });
    void ok;
  }

  return (
    <FormShell title={t("addChapterTitle")} action={action} onSubmit={submit}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("titleEnLabel")}>
          <input className={inputClass} required value={titleEn} onChange={(e) => setTitleEn(e.target.value)} placeholder={t("chapterTitlePlaceholder")} />
        </Field>
        <Field label={t("chapterNumberLabel")}>
          <input className={inputClass} type="number" min={1} max={200} required value={chapterNumber} onChange={(e) => setChapterNumber(e.target.value)} />
        </Field>
      </div>
      <details>
        <summary className="cursor-pointer text-sm font-bold text-ink">{t("advancedSettings")}</summary>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <Field label={t("titleHiLabel")} hint={t("titleHiHint")}>
            <input className={inputClass} value={titleHi} onChange={(e) => setTitleHi(e.target.value)} />
          </Field>
          <Field label={t("descriptionLabel")}>
            <input className={inputClass} value={descriptionEn} onChange={(e) => setDescriptionEn(e.target.value)} />
          </Field>
        </div>
      </details>
      <Button type="submit" size="sm" disabled={action.busy}>{action.busy ? t("saving") : t("addChapter")}</Button>
    </FormShell>
  );
}

function AddTopicForm({ node, ctx }: { node: TreeNode; ctx: Ctx }) {
  const t = useTranslations("auth.explorer");
  const action = useSaveAction();
  const topics = sortTopics(ctx.topicsByChapter[node.chapterId ?? ""] ?? []);
  const nextOrder = topics.reduce((max, tp) => Math.max(max, tp.order ?? 0), 0) + 1;
  const [titleEn, setTitleEn] = useState("");
  const [titleHi, setTitleHi] = useState("");
  const [descriptionEn, setDescriptionEn] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [objectivesEn, setObjectivesEn] = useState("");
  const [order, setOrder] = useState(String(nextOrder));

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!node.chapterId) return;
    const taken = new Set(topics.map((tp) => tp.code));
    const objectives = objectivesEn.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    const ok = await action.run(async () => {
      const created = await createTopic({
        code: uniqueSlug(slugifyTitle(titleEn), taken),
        chapterId: node.chapterId,
        titleEn: titleEn.trim(),
        titleHi: titleHi.trim() || titleEn.trim(),
        order: Number(order),
        ...(descriptionEn.trim() ? { descriptionEn: descriptionEn.trim() } : {}),
        ...(difficulty ? { difficulty } : {}),
        ...(objectives.length ? { objectivesEn: objectives, objectivesHi: objectives } : {}),
      });
      await ctx.loadTopics(node.chapterId!);
      ctx.closeForm();
      ctx.reveal(`topic:${created.id}`, ancestorsOf(node));
      ctx.notify(t("createdOk", { label: titleEn.trim() }));
    });
    void ok;
  }

  return (
    <FormShell title={t("addTopicTitle")} action={action} onSubmit={submit}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("titleEnLabel")}>
          <input className={inputClass} required value={titleEn} onChange={(e) => setTitleEn(e.target.value)} placeholder={t("topicTitlePlaceholder")} />
        </Field>
        <Field label={t("orderLabel")}>
          <input className={inputClass} type="number" min={1} required value={order} onChange={(e) => setOrder(e.target.value)} />
        </Field>
      </div>
      <details>
        <summary className="cursor-pointer text-sm font-bold text-ink">{t("advancedSettings")}</summary>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <Field label={t("titleHiLabel")} hint={t("titleHiHint")}>
            <input className={inputClass} value={titleHi} onChange={(e) => setTitleHi(e.target.value)} />
          </Field>
          <Field label={t("descriptionLabel")}>
            <input className={inputClass} value={descriptionEn} onChange={(e) => setDescriptionEn(e.target.value)} />
          </Field>
          <Field label={t("difficultyLabel")}>
            <select className={inputClass} value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
              <option value="">{t("difficultyNone")}</option>
              <option value="foundation">foundation</option>
              <option value="intermediate">intermediate</option>
              <option value="advanced">advanced</option>
            </select>
          </Field>
          <Field label={t("objectivesEnLabel")} hint={t("objectivesHint")}>
            <textarea className={cn(inputClass, "min-h-20")} value={objectivesEn} onChange={(e) => setObjectivesEn(e.target.value)} />
          </Field>
        </div>
      </details>
      <Button type="submit" size="sm" disabled={action.busy}>{action.busy ? t("saving") : t("addTopic")}</Button>
    </FormShell>
  );
}

function sortTopics(topics: readonly TopicRecord[]): TopicRecord[] {
  return [...topics].sort((a, b) => {
    const an = a.order ?? 9999;
    const bn = b.order ?? 9999;
    if (an !== bn) return an - bn;
    return (a.titleEn ?? a.id).localeCompare(b.titleEn ?? b.id);
  });
}

// ---------------- Edit forms ----------------

function EditForm({ node, ctx }: { node: TreeNode; ctx: Ctx }) {
  const t = useTranslations("auth.explorer");
  const action = useSaveAction();

  if (node.kind === "board") {
    const board = ctx.boards.find((b) => b.id === node.boardId);
    if (!board) return null;
    return <BoardEditForm board={board} ctx={ctx} action={action} />;
  }
  if (node.kind === "stream") {
    const stream = ctx.streamsById.get(node.streamId ?? "");
    if (!stream) return null;
    return <StreamEditForm stream={stream} ctx={ctx} action={action} />;
  }
  if (node.kind === "subject") {
    const subject = ctx.subjectsById.get(node.subjectId ?? "");
    if (!subject) return null;
    return <SubjectEditForm subject={subject} boardId={node.boardId} ctx={ctx} action={action} />;
  }
  if (node.kind === "chapter") {
    const chapter = Object.values(ctx.chaptersByCurriculum).flat().find((c) => c.id === node.chapterId);
    if (!chapter) return null;
    return <ChapterEditForm chapter={chapter} ctx={ctx} action={action} />;
  }
  if (node.kind === "topic") {
    const topic = Object.values(ctx.topicsByChapter).flat().find((tp) => tp.id === node.topicId);
    if (!topic) return null;
    return <TopicEditForm topic={topic} node={node} ctx={ctx} action={action} />;
  }
  // class: no scalar fields to edit inline (streams via Add stream; archive via menu)
  return (
    <p className="my-2 rounded-xl bg-surface-muted/50 px-3 py-2 text-xs text-muted">
      {t("configureStreamsTitle")}
    </p>
  );
}

type Action = ReturnType<typeof useSaveAction>;

function BoardEditForm({ board, ctx, action }: { board: BoardRecord; ctx: Ctx; action: Action }) {
  const t = useTranslations("auth.explorer");
  const tb = useTranslations("auth.curriculum.boards");
  const [form, setForm] = useState({
    nameEn: board.nameEn ?? "",
    nameHi: board.nameHi ?? "",
    shortName: board.shortName ?? "",
    category: board.category ?? "central",
    region: board.region ?? "",
  });
  async function submit(event: FormEvent) {
    event.preventDefault();
    const ok = await action.run(async () => {
      await updateBoard({
        id: board.id,
        nameEn: form.nameEn.trim(),
        nameHi: form.nameHi.trim(),
        shortName: form.shortName.trim(),
        category: (["central", "state", "other"].includes(form.category) ? form.category : "central") as "central" | "state" | "other",
        region: form.region.trim() || null,
      });
      await ctx.reloadReference();
    });
    if (ok) {
      ctx.closeForm();
      ctx.notify(t("updatedOk", { label: form.shortName.trim() || board.id }));
    }
  }
  return (
    <FormShell title={t("editBoard")} action={action} onSubmit={submit}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("nameEnLabel")}><input className={inputClass} required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} /></Field>
        <Field label={t("nameHiLabel")}><input className={inputClass} required value={form.nameHi} onChange={(e) => setForm({ ...form, nameHi: e.target.value })} /></Field>
        <details className="sm:col-span-2">
          <summary className="cursor-pointer text-sm font-bold text-ink">{t("advancedSettings")}</summary>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <Field label={tb("shortName")}><input className={inputClass} value={form.shortName} onChange={(e) => setForm({ ...form, shortName: e.target.value })} /></Field>
            <Field label={tb("region")}><input className={inputClass} value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} /></Field>
          </div>
        </details>
      </div>
      <Button type="submit" size="sm" disabled={action.busy}>{action.busy ? t("saving") : t("saveChanges")}</Button>
    </FormShell>
  );
}

function StreamEditForm({ stream, ctx, action }: { stream: StreamRecord; ctx: Ctx; action: Action }) {
  const t = useTranslations("auth.explorer");
  const [form, setForm] = useState({ nameEn: stream.nameEn ?? "", nameHi: stream.nameHi ?? "", sortOrder: String(stream.sortOrder ?? 0) });
  async function submit(event: FormEvent) {
    event.preventDefault();
    const ok = await action.run(async () => {
      await updateStream({ id: stream.id, nameEn: form.nameEn.trim(), nameHi: form.nameHi.trim(), sortOrder: Number(form.sortOrder) || 0 });
      await ctx.reloadReference();
    });
    if (ok) {
      ctx.closeForm();
      ctx.notify(t("updatedOk", { label: form.nameEn.trim() }));
    }
  }
  return (
    <FormShell title={t("editStream")} action={action} onSubmit={submit}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("nameEnLabel")}><input className={inputClass} required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} /></Field>
        <Field label={t("nameHiLabel")}><input className={inputClass} required value={form.nameHi} onChange={(e) => setForm({ ...form, nameHi: e.target.value })} /></Field>
      </div>
      <details>
        <summary className="cursor-pointer text-sm font-bold text-ink">{t("advancedSettings")}</summary>
        <div className="mt-2 max-w-xs">
          <Field label={t("displayOrderLabel")}><input className={inputClass} type="number" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} /></Field>
        </div>
      </details>
      <Button type="submit" size="sm" disabled={action.busy}>{action.busy ? t("saving") : t("saveChanges")}</Button>
    </FormShell>
  );
}

function SubjectEditForm({ subject, boardId, ctx, action }: { subject: SubjectRecord; boardId: string; ctx: Ctx; action: Action }) {
  const t = useTranslations("auth.explorer");
  const [form, setForm] = useState({ nameEn: subject.nameEn ?? "", nameHi: subject.nameHi ?? "" });
  async function submit(event: FormEvent) {
    event.preventDefault();
    const ok = await action.run(async () => {
      await updateSubject({ id: subject.id, nameEn: form.nameEn.trim(), nameHi: form.nameHi.trim() });
      await ctx.reloadReference();
      if (boardId) await ctx.loadBoardData(boardId);
    });
    if (ok) {
      ctx.closeForm();
      ctx.notify(t("updatedOk", { label: form.nameEn.trim() }));
    }
  }
  return (
    <FormShell title={t("editSubject")} action={action} onSubmit={submit}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("subjectNameEn")}><input className={inputClass} required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} /></Field>
        <Field label={t("subjectNameHi")}><input className={inputClass} required value={form.nameHi} onChange={(e) => setForm({ ...form, nameHi: e.target.value })} /></Field>
      </div>
      <Button type="submit" size="sm" disabled={action.busy}>{action.busy ? t("saving") : t("saveChanges")}</Button>
    </FormShell>
  );
}

function ChapterEditForm({ chapter, ctx, action }: { chapter: ChapterRecord; ctx: Ctx; action: Action }) {
  const t = useTranslations("auth.explorer");
  const [form, setForm] = useState({
    titleEn: chapter.titleEn ?? "",
    titleHi: chapter.titleHi ?? "",
    chapterNumber: String(chapter.chapterNumber ?? chapter.order ?? 1),
    descriptionEn: chapter.descriptionEn ?? "",
  });
  async function submit(event: FormEvent) {
    event.preventDefault();
    const ok = await action.run(async () => {
      await updateChapter({
        id: chapter.id,
        titleEn: form.titleEn.trim(),
        titleHi: form.titleHi.trim() || form.titleEn.trim(),
        chapterNumber: Number(form.chapterNumber),
        ...(form.descriptionEn.trim() ? { descriptionEn: form.descriptionEn.trim() } : {}),
      });
      if (chapter.curriculumId) await ctx.reloadChapters(chapter.curriculumId);
    });
    if (ok) {
      ctx.closeForm();
      ctx.notify(t("updatedOk", { label: form.titleEn.trim() }));
    }
  }
  return (
    <FormShell title={t("editChapter")} action={action} onSubmit={submit}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("titleEnLabel")}><input className={inputClass} required value={form.titleEn} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} /></Field>
        <Field label={t("chapterNumberLabel")}><input className={inputClass} type="number" min={1} max={200} required value={form.chapterNumber} onChange={(e) => setForm({ ...form, chapterNumber: e.target.value })} /></Field>
      </div>
      <details>
        <summary className="cursor-pointer text-sm font-bold text-ink">{t("advancedSettings")}</summary>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <Field label={t("titleHiLabel")} hint={t("titleHiHint")}><input className={inputClass} value={form.titleHi} onChange={(e) => setForm({ ...form, titleHi: e.target.value })} /></Field>
          <Field label={t("descriptionLabel")}><input className={inputClass} value={form.descriptionEn} onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })} /></Field>
        </div>
      </details>
      <Button type="submit" size="sm" disabled={action.busy}>{action.busy ? t("saving") : t("saveChanges")}</Button>
    </FormShell>
  );
}

function TopicEditForm({ topic, node, ctx, action }: { topic: TopicRecord; node: TreeNode; ctx: Ctx; action: Action }) {
  const t = useTranslations("auth.explorer");
  const [form, setForm] = useState({
    titleEn: topic.titleEn ?? "",
    titleHi: topic.titleHi ?? "",
    order: String(topic.order ?? 1),
    difficulty: topic.difficulty ?? "",
    objectivesEn: (topic.objectivesEn ?? []).join("\n"),
    objectivesHi: (topic.objectivesHi ?? []).join("\n"),
  });
  async function submit(event: FormEvent) {
    event.preventDefault();
    const objectivesEn = form.objectivesEn.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    const objectivesHi = form.objectivesHi.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    const ok = await action.run(async () => {
      await updateTopic({
        id: topic.id,
        titleEn: form.titleEn.trim(),
        titleHi: form.titleHi.trim() || form.titleEn.trim(),
        order: Number(form.order),
        ...(form.difficulty ? { difficulty: form.difficulty } : {}),
        objectivesEn,
        objectivesHi: objectivesHi.length === objectivesEn.length ? objectivesHi : objectivesEn,
      });
      if (node.chapterId) await ctx.loadTopics(node.chapterId);
    });
    if (ok) {
      ctx.closeForm();
      ctx.notify(t("updatedOk", { label: form.titleEn.trim() }));
    }
  }
  return (
    <FormShell title={t("editTopic")} action={action} onSubmit={submit}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("titleEnLabel")}><input className={inputClass} required value={form.titleEn} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} /></Field>
        <Field label={t("orderLabel")}><input className={inputClass} type="number" min={1} required value={form.order} onChange={(e) => setForm({ ...form, order: e.target.value })} /></Field>
      </div>
      <details>
        <summary className="cursor-pointer text-sm font-bold text-ink">{t("advancedSettings")}</summary>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <Field label={t("titleHiLabel")} hint={t("titleHiHint")}><input className={inputClass} value={form.titleHi} onChange={(e) => setForm({ ...form, titleHi: e.target.value })} /></Field>
          <Field label={t("difficultyLabel")}>
            <select className={inputClass} value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })}>
              <option value="">{t("difficultyNone")}</option>
              <option value="foundation">foundation</option>
              <option value="intermediate">intermediate</option>
              <option value="advanced">advanced</option>
            </select>
          </Field>
          <Field label={t("objectivesEnLabel")} hint={t("objectivesHint")}><textarea className={cn(inputClass, "min-h-20")} value={form.objectivesEn} onChange={(e) => setForm({ ...form, objectivesEn: e.target.value })} /></Field>
          <Field label={t("objectivesHiLabel")} hint={t("objectivesHint")}><textarea className={cn(inputClass, "min-h-20")} value={form.objectivesHi} onChange={(e) => setForm({ ...form, objectivesHi: e.target.value })} /></Field>
        </div>
      </details>
      <Button type="submit" size="sm" disabled={action.busy}>{action.busy ? t("saving") : t("saveChanges")}</Button>
    </FormShell>
  );
}

// ---------------- Bulk / CSV / content panels ----------------

function BulkChaptersPanel({ node, ctx }: { node: TreeNode; ctx: Ctx }) {
  const t = useTranslations("auth.explorer");
  const action = useSaveAction();
  const curriculum = (ctx.curriculaByBoard[node.boardId] ?? []).find((c) => c.id === node.curriculumId);
  const allChapters = node.curriculumId ? (ctx.chaptersByCurriculum[node.curriculumId] ?? []) : [];
  const [text, setText] = useState("");
  const [report, setReport] = useState<string | null>(null);
  const lines = parseBulkLines(text, allChapters.map((c) => c.titleEn ?? ""));
  const valid = lines.filter((l) => l.titleEn && !l.error);
  const nextNumber = allChapters.reduce((max, c) => Math.max(max, c.chapterNumber ?? c.order ?? 0), 0) + 1;

  async function confirm() {
    if (!curriculum || !node.curriculumId || !node.subjectId) return;
    const taken = new Set(allChapters.map((c) => c.code));
    let created = 0;
    const failures: string[] = [];
    let number = nextNumber;
    let firstId: string | null = null;
    const ok = await action.run(async () => {
      for (const line of valid) {
        const code = uniqueSlug(slugifyTitle(line.titleEn), taken);
        taken.add(code);
        try {
          const res = await createChapter({
            code,
            curriculumId: node.curriculumId,
            subjectId: node.subjectId,
            titleEn: line.titleEn,
            titleHi: line.titleHi,
            chapterNumber: number,
          });
          firstId = firstId ?? res.id;
          number += 1;
          created += 1;
        } catch {
          failures.push(`${line.line}: ${line.titleEn}`);
        }
      }
      await ctx.reloadChapters(node.curriculumId!);
    });
    if (ok) {
      setReport(t("bulkResult", { created, failed: failures.length }));
      if (created > 0 && firstId) ctx.reveal(`chapter:${firstId}`, ancestorsOf(node));
      if (failures.length === 0 && created > 0) setText("");
    }
  }

  return (
    <div className="my-2 space-y-3 rounded-xl border border-border bg-surface-muted/40 p-3">
      <h4 className="font-display text-sm font-extrabold text-ink">{t("bulkChaptersTitle")}</h4>
      <p className="text-xs leading-5 text-muted">{t("bulkHint")}</p>
      <Field label={t("bulkChaptersLabel")}>
        <textarea className={cn(inputClass, "min-h-28")} value={text} onChange={(e) => { setText(e.target.value); setReport(null); }} placeholder={t("bulkChaptersPlaceholder")} />
      </Field>
      {text.trim() ? (
        <ul className="space-y-1 text-xs" aria-label={t("bulkPreviewLabel")}>
          {lines.filter((l) => l.titleEn || l.error).map((l) => (
            <li key={l.line} className={l.error ? "text-warning" : "text-muted"}>
              {l.line}. {l.titleEn || "—"}{l.error ? ` — ${t(`bulkError.${l.error}` as never)}` : ""}
            </li>
          ))}
        </ul>
      ) : null}
      {report ? <p role="status" className="text-sm font-semibold text-ink">{report}</p> : null}
      {action.errorText ? <p role="alert" className="text-xs font-semibold text-danger">{friendlyError(action.errorText, t as ExplorerTranslator)}</p> : null}
      <Button type="button" size="sm" disabled={action.busy || valid.length === 0} onClick={() => void confirm()}>
        {action.busy ? t("saving") : t("bulkCreateChapters", { count: valid.length })}
      </Button>
    </div>
  );
}

function BulkTopicsPanel({ node, ctx }: { node: TreeNode; ctx: Ctx }) {
  const t = useTranslations("auth.explorer");
  const action = useSaveAction();
  const topics = sortTopics(ctx.topicsByChapter[node.chapterId ?? ""] ?? []);
  const [text, setText] = useState("");
  const [report, setReport] = useState<string | null>(null);
  const lines = parseBulkLines(text, topics.map((tp) => tp.titleEn ?? ""));
  const valid = lines.filter((l) => l.titleEn && !l.error);

  async function confirm() {
    if (!node.chapterId) return;
    const taken = new Set(topics.map((tp) => tp.code));
    let created = 0;
    let failed = 0;
    let firstId: string | null = null;
    let order = topics.reduce((max, tp) => Math.max(max, tp.order ?? 0), 0) + 1;
    const ok = await action.run(async () => {
      for (const line of valid) {
        const code = uniqueSlug(slugifyTitle(line.titleEn), taken);
        taken.add(code);
        try {
          const res = await createTopic({ code, chapterId: node.chapterId, titleEn: line.titleEn, titleHi: line.titleHi, order });
          firstId = firstId ?? res.id;
          order += 1;
          created += 1;
        } catch {
          failed += 1;
        }
      }
      await ctx.loadTopics(node.chapterId!);
    });
    if (ok) {
      setReport(t("bulkResult", { created, failed }));
      if (created > 0 && firstId) ctx.reveal(`topic:${firstId}`, ancestorsOf(node));
      if (failed === 0 && created > 0) setText("");
    }
  }

  return (
    <div className="my-2 space-y-3 rounded-xl border border-border bg-surface-muted/40 p-3">
      <h4 className="font-display text-sm font-extrabold text-ink">{t("bulkTopicsTitle")}</h4>
      <p className="text-xs leading-5 text-muted">{t("bulkHint")}</p>
      <Field label={t("bulkTopicsLabel")}>
        <textarea className={cn(inputClass, "min-h-28")} value={text} onChange={(e) => { setText(e.target.value); setReport(null); }} placeholder={t("bulkTopicsPlaceholder")} />
      </Field>
      {text.trim() ? (
        <ul className="space-y-1 text-xs">
          {lines.filter((l) => l.titleEn || l.error).map((l) => (
            <li key={l.line} className={l.error ? "text-warning" : "text-muted"}>
              {l.line}. {l.titleEn || "—"}{l.error ? ` — ${t(`bulkError.${l.error}` as never)}` : ""}
            </li>
          ))}
        </ul>
      ) : null}
      {report ? <p role="status" className="text-sm font-semibold text-ink">{report}</p> : null}
      {action.errorText ? <p role="alert" className="text-xs font-semibold text-danger">{friendlyError(action.errorText, t as ExplorerTranslator)}</p> : null}
      <Button type="button" size="sm" disabled={action.busy || valid.length === 0} onClick={() => void confirm()}>
        {action.busy ? t("saving") : t("bulkCreateTopics", { count: valid.length })}
      </Button>
    </div>
  );
}

function CsvImportPanel({ node, ctx }: { node: TreeNode; ctx: Ctx }) {
  const t = useTranslations("auth.explorer");
  const action = useSaveAction();
  const curriculum = (ctx.curriculaByBoard[node.boardId] ?? []).find((c) => c.id === node.curriculumId);
  const existingChapters = useMemo(
    () =>
      curriculum && node.curriculumId && node.subjectId
        ? chaptersForSubject(ctx.chaptersByCurriculum[node.curriculumId] ?? [], curriculum, node.subjectId)
        : [],
    [curriculum, node.curriculumId, node.subjectId, ctx.chaptersByCurriculum],
  );
  const [rows, setRows] = useState<CurriculumCsvRow[] | null>(null);
  const [fileName, setFileName] = useState("");
  const [importKey, setImportKey] = useState("");
  const [report, setReport] = useState<string | null>(null);
  const [dryRunDone, setDryRunDone] = useState(false);

  const chapterGroups = useMemo(() => {
    if (!rows) return [];
    const map = new Map<string, CurriculumCsvRow[]>();
    for (const row of rows) {
      const key = `${row.chapterNumber}|${row.chapterTitleEn.toLowerCase()}`;
      map.set(key, [...(map.get(key) ?? []), row]);
    }
    return [...map.values()];
  }, [rows]);

  const clientErrors = useMemo(() => {
    if (!rows) return [] as string[];
    const errors: string[] = [];
    for (const row of rows) {
      if (row.error) errors.push(`${row.row}: ${t(`csvError.${row.error}` as never)}`);
      if (row.chapterTitleEn && existingChapters.some((c) => (c.titleEn ?? "").toLowerCase() === row.chapterTitleEn.toLowerCase())) {
        errors.push(`${row.row}: ${t("csvError.duplicate-existing")}`);
      }
    }
    return errors;
  }, [rows, existingChapters, t]);

  function downloadTemplate() {
    const csv = [
      "chapterNumber,chapterTitleEn,chapterTitleHi,topicNumber,topicTitleEn,topicTitleHi,descriptionEn",
      '1,"Rational Numbers","परिमेय संख्याएँ",1,"Introduction","परिचय",""',
      '1,"Rational Numbers","परिमेय संख्याएँ",2,"Properties of rational numbers","परिमेय संख्याओं के गुण",""',
      '2,"Linear Equations","रैखिक समीकरण",1,"Introduction","परिचय",""',
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "curriculum-import-template.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function onFile(file: File | undefined) {
    setReport(null);
    setDryRunDone(false);
    if (!file) return;
    if (file.size > 512_000) {
      setReport(t("csvTooLarge"));
      return;
    }
    const text = await file.text();
    const parsed = parseCurriculumCsv(text);
    setFileName(file.name);
    if (parsed.error) {
      setRows(null);
      setReport(`${t("csvError.invalidFile")}: ${t(`csvError.${parsed.error}` as never)}`);
      return;
    }
    setRows([...parsed.rows]);
    setImportKey(`explorer-${curriculum?.id ?? "curr"}-${node.subjectId ?? "subj"}-${Date.now()}`);
  }

  function chapterRowsForImport() {
    const taken = new Set(existingChapters.map((c) => c.code));
    return chapterGroups.map((group) => {
      const first = group[0]!;
      const code = uniqueSlug(slugifyTitle(first.chapterTitleEn), taken);
      taken.add(code);
      return {
        code,
        curriculumId: curriculum!.id,
        subjectId: node.subjectId,
        titleEn: first.chapterTitleEn,
        titleHi: first.chapterTitleHi,
        chapterNumber: first.chapterNumber ?? 1,
        descriptionEn: first.descriptionEn || undefined,
      };
    });
  }

  async function dryRun() {
    if (!rows || !curriculum || !node.curriculumId) return;
    const ok = await action.run(async () => {
      const res = await importContentRows({ type: "chapters", importKey: `${importKey}-chapters`, dryRun: true, rows: chapterRowsForImport() });
      const failed = res.results.filter((r) => r.status === "failed" || r.status === "skipped_duplicate");
      if (failed.length > 0) throw new Error("dry-run failed");
      setDryRunDone(true);
      setReport(t("csvDryRunOk"));
    });
    if (!ok) setReport(t("csvDryRunFailed"));
  }

  async function confirmImport() {
    if (!rows || !dryRunDone || !curriculum || !node.curriculumId) return;
    const chaptersToCreate = chapterRowsForImport();
    const codeByChapterKey = new Map<string, string>();
    chapterGroups.forEach((group, index) => {
      const first = group[0]!;
      codeByChapterKey.set(`${first.chapterNumber}|${first.chapterTitleEn.toLowerCase()}`, chaptersToCreate[index]!.code);
    });
    let reportText = "";
    const ok = await action.run(async () => {
      const chapterResult = await importContentRows({ type: "chapters", importKey: `${importKey}-chapters`, rows: chaptersToCreate });
      const chapterFailed = chapterResult.results.filter((r) => r.status === "failed").length;
      const topicRows: Record<string, unknown>[] = [];
      for (const group of chapterGroups) {
        const first = group[0]!;
        const code = codeByChapterKey.get(`${first.chapterNumber}|${first.chapterTitleEn.toLowerCase()}`);
        if (!code) continue;
        const chapterId = `${curriculum.id}--${code}`;
        const taken = new Set<string>();
        group.filter((r) => r.topicTitleEn).forEach((r, idx) => {
          const topicCode = uniqueSlug(slugifyTitle(r.topicTitleEn), taken);
          taken.add(topicCode);
          topicRows.push({
            code: topicCode,
            chapterId,
            titleEn: r.topicTitleEn,
            titleHi: r.topicTitleHi || r.topicTitleEn,
            order: r.topicNumber ?? idx + 1,
          });
        });
      }
      let topicFailed = 0;
      if (topicRows.length > 0) {
        const topicResult = await importContentRows({ type: "topics", importKey: `${importKey}-topics`, rows: topicRows });
        topicFailed = topicResult.results.filter((r) => r.status === "failed").length;
      }
      await ctx.reloadChapters(node.curriculumId!);
      reportText = t("csvImported", { chapters: chapterGroups.length - chapterFailed, topicsFailed: topicFailed });
    });
    if (ok) {
      setReport(reportText);
      setRows(null);
      ctx.reveal(node.key, ancestorsOf(node));
      ctx.notify(reportText);
    }
  }

  return (
    <div className="my-2 space-y-3 rounded-xl border border-border bg-surface-muted/40 p-3">
      <h4 className="font-display text-sm font-extrabold text-ink">{t("csvImportTitle")}</h4>
      <p className="text-xs leading-5 text-muted">{t("csvImportHint")}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" size="sm" onClick={downloadTemplate}>{t("csvTemplate")}</Button>
        <label className="text-sm font-bold text-ink">
          {t("csvFileLabel")}
          <input type="file" accept=".csv,text/csv" className="mt-1 block text-sm font-normal" onChange={(e) => void onFile(e.target.files?.[0])} />
        </label>
      </div>
      {fileName ? <p className="text-xs text-muted">{fileName}</p> : null}
      {rows ? (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-ink">{t("csvPreviewSummary", { chapters: chapterGroups.length, rows: rows.length })}</p>
          {clientErrors.length > 0 ? (
            <ul className="space-y-1 text-xs text-warning" role="alert">
              {clientErrors.slice(0, 20).map((error, i) => <li key={i}>{error}</li>)}
            </ul>
          ) : null}
          <ol className="max-h-48 space-y-1 overflow-y-auto text-xs text-muted">
            {chapterGroups.map((group) => {
              const first = group[0]!;
              return (
                <li key={`${first.chapterNumber}-${first.chapterTitleEn}`}>
                  <span className="font-bold text-ink">{first.chapterNumber}. {first.chapterTitleEn}</span>
                  {group.filter((r) => r.topicTitleEn).map((r) => (
                    <span key={r.row} className="block pl-4">- {r.topicTitleEn}</span>
                  ))}
                </li>
              );
            })}
          </ol>
        </div>
      ) : null}
      {report ? <p role="status" className="text-sm font-semibold text-ink">{report}</p> : null}
      {action.errorText ? <p role="alert" className="text-xs font-semibold text-danger">{friendlyError(action.errorText, t as ExplorerTranslator)}</p> : null}
      {rows ? (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" size="sm" disabled={action.busy || clientErrors.length > 0} onClick={() => void dryRun()}>
            {action.busy ? t("saving") : t("csvDryRun")}
          </Button>
          <Button type="button" size="sm" disabled={action.busy || !dryRunDone || clientErrors.length > 0} onClick={() => void confirmImport()}>
            {t("csvConfirm")}
          </Button>
        </div>
      ) : null}
      <p className="text-[11px] leading-5 text-muted">{t("csvDraftsNote")}</p>
    </div>
  );
}

const CONTENT_KINDS = ["lesson", "video", "note", "resource", "question"] as const;

function AddContentPanel({ node, ctx }: { node: TreeNode; ctx: Ctx }) {
  const t = useTranslations("auth.explorer");
  const ts = useTranslations("auth.cms.studio");
  const [kind, setKind] = useState<string>("lesson");
  return (
    <div className="my-2 space-y-3 rounded-xl border border-border bg-surface-muted/40 p-3">
      <p className="text-sm font-bold text-ink">{t("addContent")}</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("contentType")}>
        {CONTENT_KINDS.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() => setKind(k)}
            className={cn(
              "min-h-9 rounded-full border px-3 text-xs font-extrabold",
              kind === k ? "border-brand bg-brand text-on-brand" : "border-border bg-surface text-ink hover:bg-surface-muted",
            )}
          >
            {ts(`type.${k}` as never)}
          </button>
        ))}
      </div>
      <ContentForm
        key={`${kind}-${node.topicId}`}
        type={kind}
        initialCurriculumId={node.curriculumId}
        initialChapterId={node.chapterId ?? null}
        initialTopicId={node.topicId ?? null}
        hideCascade
        onSaved={(revisionId) => {
          void ctx.loadTopicContent(node.topicId ?? "");
          ctx.closeForm();
          ctx.reveal(`content:${revisionId}`, [...ancestorsOf(node), node.key]);
          ctx.notify(t("createdOk", { label: ts(`type.${kind}` as never) }));
        }}
      />
    </div>
  );
}

function EditContentPanel({ node, ctx }: { node: TreeNode; ctx: Ctx }) {
  const t = useTranslations("auth.explorer");
  const [full, setFull] = useState<{ revision: ContentRevision; answerKey: Record<string, unknown> | null } | null>(null);
  const [failed, setFailed] = useState(false);
  const revisionId = node.key.slice("content:".length);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await getContentRevision(revisionId);
        if (!cancelled) setFull(result);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [revisionId]);

  if (failed) return <p role="alert" className="my-2 text-sm font-semibold text-danger">{t("branchLoadError")}</p>;
  if (!full) return <p className="my-2 text-sm text-muted">{t("loadingNode")}</p>;
  return (
    <div className="my-2 rounded-xl border border-border bg-surface-muted/40 p-3">
      <ContentForm
        type={full.revision.type}
        revision={full.revision}
        answerKey={full.answerKey}
        initialCurriculumId={node.curriculumId}
        initialChapterId={node.chapterId ?? null}
        initialTopicId={node.topicId ?? null}
        hideCascade
        onSaved={() => {
          void ctx.loadTopicContent(node.topicId ?? "");
          ctx.closeForm();
          ctx.notify(t("updatedOk", { label: full.revision.titleEn ?? node.label }));
        }}
      />
    </div>
  );
}

function TopicContentPanel({ node, ctx }: { node: TreeNode; ctx: Ctx }) {
  const t = useTranslations("auth.explorer");
  const content = node.topicId ? ctx.contentByTopic[node.topicId] : undefined;
  useEffect(() => {
    if (node.topicId && !(node.topicId in ctx.contentByTopic)) {
      void ctx.loadTopicContent(node.topicId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [node.topicId]);
  return (
    <div className="my-2 rounded-xl border border-border bg-surface-muted/40 p-3">
      <h4 className="font-display text-sm font-extrabold text-ink">{t("associatedContentHeading")}</h4>
      {content === undefined ? (
        <p className="mt-1 text-sm text-muted">{t("loadingNode")}</p>
      ) : content.length === 0 ? (
        <p className="mt-1 text-sm text-muted">{t("noContentForTopic")}</p>
      ) : (
        <ul className="mt-2 divide-y divide-border rounded-xl border border-border bg-surface">
          {content.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold text-ink">{item.titleEn ?? item.id}</span>
                <span className="block text-xs text-muted">{item.type}</span>
              </span>
              <StatusBadge status={item.status} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
