"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AuthErrorAlert, AuthSuccessAlert } from "@/components/auth/auth-ui";
import { collectPages } from "@/components/admin/curriculum-explorer-utils";
import { callBackend } from "@/lib/firebase/callable-transport";
import {
  getContentRevision,
  listContentRevisions,
  type ContentRevision,
} from "@/services/cms/cms-service";
import type { CreateAssessmentInput } from "@/services/learning/assessment-service";
import { useCmsError } from "./use-cms-error";
import { CurriculumCascade, StatusBadge } from "./shared";
import { editorField, getReason, usePublishingAccess, useDraftWarning } from "./editor-tools";

type Draft = CreateAssessmentInput & { changeSummary?: string | null };
type Row = Draft & {
  id: string;
  boardId: string;
  grade: number;
  version: string;
  working?: Draft | null;
  status: string;
  canPublish: boolean;
  canAuthor: boolean;
  held: boolean;
  canModerate: boolean;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
  publicationMethod?: string;
  revisionNumber: number;
  createdBy: string;
  editedBy: string;
  revisionId?: string;
};
type History = {
  items: Row[];
  history: Row[];
  nextCursor: string | null;
  events?: { action: string; revisionId?: string; actorUid: string; at: string; reason?: string }[];
};
const read = (data: Record<string, unknown>) =>
  callBackend<typeof data, History>("listAdminAssessments", data);
const manage = (data: Record<string, unknown>) =>
  callBackend<typeof data, { version: string; status: string }>("manageAssessment", data);
function formData(row?: Draft): Draft {
  return {
    titleEn: row?.titleEn ?? "",
    titleHi: row?.titleHi ?? "",
    kind: row?.kind ?? "practice",
    curriculumId: row?.curriculumId ?? "",
    subjectId: row?.subjectId ?? "",
    chapterId: row?.chapterId ?? null,
    topicId: row?.topicId ?? null,
    streamId: row?.streamId ?? null,
    language: row?.language ?? null,
    questions: row?.questions ?? [],
    passPercent: row?.passPercent ?? 60,
    negativePerWrong: row?.negativePerWrong ?? 0,
    resultsMode: row?.resultsMode ?? "full",
    maxAttempts: row?.maxAttempts ?? null,
    timeLimitSec: row?.timeLimitSec ?? null,
    bonusOnly: row?.bonusOnly ?? false,
    changeSummary: row?.changeSummary ?? "",
  };
}
function AssessmentPreview({ draft }: { draft: Draft }) {
  const t = useTranslations("auth.assessments"),
    d = useTranslations("auth.cms.direct");
  const c = useTranslations("auth.cms.common");
  const errorText = useCmsError();
  const [result, setResult] = useState<{
    refs: Draft["questions"];
    questions: ContentRevision[];
    error?: string;
  } | null>(null);
  // Do not render questions from the previous selection during the next read.
  const current = result?.refs === draft.questions ? result : null;
  const questions = current?.questions ?? [];
  useEffect(() => {
    let active = true;
    (async () => {
      const loaded: ContentRevision[] = [];
      for (const q of draft.questions) {
        if (!active) return;
        loaded.push((await getContentRevision(q.revisionId)).revision);
      }
      if (active) setResult({ refs: draft.questions, questions: loaded });
    })().catch((e) => {
      if (active) setResult({ refs: draft.questions, questions: [], error: errorText(e) });
    });
    return () => {
      active = false;
    };
  }, [draft.questions, errorText]);
  return (
    <div className="space-y-2 rounded-lg bg-surface-muted p-4 text-sm">
      <h3 className="font-bold">
        {draft.titleEn} {draft.titleHi}
      </h3>
      <p>
        {t("passMark", { percent: draft.passPercent })} · {t("adminNegative")}{" "}
        {draft.negativePerWrong} ·{" "}
        {t(draft.resultsMode === "full" ? "adminResultsFull" : "adminResultsScoreOnly")}
      </p>
      {draft.timeLimitSec && (
        <p>
          {d("timeLimit")} · {draft.timeLimitSec}
        </p>
      )}
      {!current && <p role="status">{c("loading")}</p>}
      <AuthErrorAlert message={current?.error ?? null} />
      <ol className="list-inside list-decimal space-y-2">
        {current &&
          !current.error &&
          draft.questions.map((q, i) => (
            <li className="break-words" key={q.revisionId}>
              {String(questions[i]?.statementEn ?? q.revisionId)} · {t("adminMarks")} {q.marks}
              {typeof questions[i]?.statementHi === "string" && (
                <p lang="hi">{String(questions[i].statementHi)}</p>
              )}
              {Array.isArray(questions[i]?.options) && (
                <ul className="ml-5 list-disc">
                  {(
                    questions[i].options as { id: string; labelEn: string; labelHi?: string }[]
                  ).map((o) => (
                    <li key={o.id}>
                      {o.labelEn}
                      {o.labelHi && <span lang="hi"> · {o.labelHi}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
      </ol>
    </div>
  );
}

function AssessmentEditor({
  source,
  copy,
  close,
}: {
  source?: Row;
  copy?: boolean;
  close: (notice?: string) => void;
}) {
  const t = useTranslations("auth.assessments"),
    c = useTranslations("auth.cms.common"),
    f = useTranslations("auth.cms.form"),
    d = useTranslations("auth.cms.direct"),
    lib = useTranslations("auth.cms.library");
  const access = usePublishingAccess(),
    errorText = useCmsError();
  const row = copy ? undefined : source;
  const [form, setForm] = useState(() => formData(source?.working ?? source));
  const [questions, setQuestions] = useState<ContentRevision[]>([]);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [preview, setPreview] = useState(false);
  const [saved, setSaved] = useState(JSON.stringify(form)),
    [savedAt, setSavedAt] = useState(row?.updatedAt);
  const dirty = saved !== JSON.stringify(form);
  useDraftWarning(dirty);
  const [pointer, setPointer] = useState({ id: row?.id, version: row?.version });
  const pending = useRef<string | null>(null),
    saving = useRef(false);
  const change = (patch: Partial<Draft>) => setForm((prev) => ({ ...prev, ...patch }));
  useEffect(() => {
    let active = true;
    if (form.curriculumId)
      void collectPages((cursor) =>
        listContentRevisions({
          curriculumId: form.curriculumId,
          type: "question",
          status: "published",
          limit: 50,
          ...(cursor ? { cursor } : {}),
        }),
      )
        .then((q) => {
          if (active) setQuestions(q);
        })
        .catch((e) => {
          if (active) setError(errorText(e));
        });
    return () => {
      active = false;
    };
  }, [errorText, form.curriculumId]);
  const eligible = questions.filter(
    (q) => q.curriculumId === form.curriculumId && q.subjectId === form.subjectId,
  );
  const stale = form.questions.filter((q) => !eligible.some((x) => q.revisionId === x.id));
  async function save(publish: boolean) {
    if (saving.current) return;
    if (
      !form.titleEn.trim() ||
      !form.curriculumId ||
      !form.subjectId ||
      (publish && (form.titleEn.trim().length < 3 || !form.questions.length || stale.length))
    ) {
      setError(stale.length ? d("questionMissing") : d("invalid"));
      return;
    }
    if (publish && !window.confirm(d("confirm"))) return;
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      const digest = JSON.stringify(form);
      pending.current ??= crypto.randomUUID();
      const requestId = pending.current;
      let id = pointer.id;
      if (!id) {
        const res = await callBackend<Record<string, unknown>, { assessmentId: string }>(
          "createAssessment",
          { ...form, draftOnly: true, requestId },
        );
        id = res.assessmentId;
      } else
        await manage({
          operation: "save",
          assessmentId: id,
          expectedVersion: pointer.version,
          mutationId: requestId,
          draft: form,
        });
      setSaved(digest);
      pending.current = null;
      setPointer({ id, version: requestId });
      setSavedAt(new Date().toISOString());
      if (publish)
        await manage({ operation: "publish", assessmentId: id, expectedVersion: requestId });
      close(publish ? t("adminPublished") : d("saved"));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
      saving.current = false;
    }
  }
  return (
    <form
      className="space-y-4 rounded-xl border border-border bg-surface p-4 text-sm shadow-card"
      onSubmit={(e) => {
        e.preventDefault();
        void save(false);
      }}
    >
      <fieldset disabled={busy} className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg font-bold text-brand">
            {row ? c("edit") : t("adminCreate")}
          </h3>
          <StatusBadge status={row?.status ?? "draft"} />
          {row?.working && row.status === "published" && <span>{d("changes")}</span>}
          {savedAt && <span>{f("lastSaved", { time: new Date(savedAt).toLocaleString() })}</span>}
          {dirty && <strong className="text-warning">{f("unsavedChanges")}</strong>}
          <Button data-leave-editor="" variant="ghost" onClick={() => close()}>
            {c("cancel")}
          </Button>
        </div>
        <CurriculumCascade
          curriculumId={form.curriculumId}
          subjectId={form.subjectId}
          chapterId={form.chapterId ?? null}
          topicId={form.topicId ?? null}
          locked={!!pointer.id}
          lockSubject={!!pointer.id}
          onCurriculum={(curriculumId) => change({ curriculumId, questions: [], streamId: null })}
          onSubject={(subjectId) => {
            if (!pointer.id && form.subjectId !== subjectId) change({ subjectId, questions: [] });
          }}
          onChapter={(chapterId) => change({ chapterId })}
          onTopic={(topicId) => change({ topicId })}
          required
        />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label>
            {f("titleEn")} *
            <input
              className={editorField}
              required
              maxLength={200}
              value={form.titleEn}
              onChange={(e) => change({ titleEn: e.target.value })}
            />
          </label>
          <label>
            {f("titleHi")}
            <input
              className={editorField}
              maxLength={200}
              value={form.titleHi}
              onChange={(e) => change({ titleHi: e.target.value })}
            />
          </label>
          <label>
            {t("colType")}
            <select
              className={editorField}
              value={form.kind}
              onChange={(e) => change({ kind: e.target.value as Draft["kind"] })}
            >
              <option value="practice">{t("adminKindPractice")}</option>
              <option value="chapter_test">{t("adminKindChapter")}</option>
              <option value="subject_test">{t("adminKindSubject")}</option>
            </select>
          </label>
          <label>
            {f("language")}
            <select
              className={editorField}
              value={form.language ?? ""}
              onChange={(e) => change({ language: e.target.value || null })}
            >
              <option value="">{lib("allLanguages")}</option>
              {["en", "hi", "mr", "gu"].map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <label>
            {t("passMark", { percent: form.passPercent })}
            <input
              className={editorField}
              type="number"
              min={0}
              max={100}
              value={form.passPercent}
              onChange={(e) => change({ passPercent: +e.target.value })}
            />
          </label>
          <label>
            {t("adminNegative")}
            <input
              className={editorField}
              type="number"
              min={0}
              max={10}
              step="any"
              value={form.negativePerWrong}
              onChange={(e) => change({ negativePerWrong: +e.target.value })}
            />
          </label>
          <label>
            {d("timeLimit")}
            <input
              className={editorField}
              type="number"
              min={1}
              max={86400}
              value={form.timeLimitSec ?? ""}
              onChange={(e) => change({ timeLimitSec: e.target.value ? +e.target.value : null })}
            />
          </label>
          <label>
            {d("attempts")}
            <input
              className={editorField}
              type="number"
              min={1}
              max={20}
              value={form.maxAttempts ?? ""}
              onChange={(e) => change({ maxAttempts: e.target.value ? +e.target.value : null })}
            />
          </label>
          <label>
            {t("results")}
            <select
              className={editorField}
              value={form.resultsMode}
              onChange={(e) => change({ resultsMode: e.target.value as Draft["resultsMode"] })}
            >
              <option value="full">{t("adminResultsFull")}</option>
              <option value="score_only">{t("adminResultsScoreOnly")}</option>
            </select>
          </label>
        </div>
        <label className="flex gap-2">
          <input
            type="checkbox"
            disabled={!!pointer.id || !access.superAdmin}
            checked={form.bonusOnly}
            onChange={(e) => change({ bonusOnly: e.target.checked })}
          />
          {t("adminBonusOnly")}
        </label>
        <h4 className="font-semibold">{t("adminQuestions")}</h4>
        {!eligible.length && <p>{t("adminNoQuestions")}</p>}
        {stale.map((q) => (
          <p key={q.contentId} className="text-warning">
            {d("questionMissing")}{" "}
            <Button
              variant="ghost"
              onClick={() => change({ questions: form.questions.filter((x) => x !== q) })}
            >
              {f("removeBlock")}
            </Button>
          </p>
        ))}
        {eligible.map((q) => {
          const selected = form.questions.find((x) => x.revisionId === q.id);
          return (
            <div className="flex items-center justify-between gap-2" key={q.id}>
              <label className="flex gap-2">
                <input
                  type="checkbox"
                  checked={!!selected}
                  onChange={(e) =>
                    change({
                      questions: e.target.checked
                        ? [
                            ...form.questions.filter((x) => x.contentId !== q.contentId),
                            {
                              contentId: q.contentId,
                              revisionId: q.id,
                              marks: q.suggestedMarks || 1,
                            },
                          ]
                        : form.questions.filter((x) => x !== selected),
                    })
                  }
                />
                {q.titleEn}
              </label>
              {selected && (
                <input
                  className="w-20 rounded border border-border p-2"
                  aria-label={t("adminMarks")}
                  type="number"
                  min={0.01}
                  step="any"
                  max={100}
                  value={selected.marks ?? 1}
                  onChange={(e) =>
                    change({
                      questions: form.questions.map((x) =>
                        x === selected ? { ...x, marks: +e.target.value } : x,
                      ),
                    })
                  }
                />
              )}
            </div>
          );
        })}
        <label className="block">
          {d("summary")}
          <input
            value={form.changeSummary ?? ""}
            maxLength={500}
            className={editorField}
            onChange={(e) => change({ changeSummary: e.target.value })}
          />
        </label>
        {preview && <AssessmentPreview draft={form} />}
        <AuthErrorAlert message={error || access.error} />
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" type="submit">
            {busy ? c("loading") : d("save")}
          </Button>
          <Button variant="soft" onClick={() => setPreview(!preview)}>
            {lib("preview")}
          </Button>
          {(row ? row.canPublish : access.canPublish) && (
            <Button onClick={() => void save(true)}>
              {d(
                row?.status === "published"
                  ? "update"
                  : row?.status === "unpublished"
                    ? "republish"
                    : "publish",
              )}
            </Button>
          )}
        </div>
      </fieldset>
    </form>
  );
}

export function AssessmentLibrary({
  assessmentId,
  affected,
}: {
  assessmentId?: string;
  affected?: string;
}) {
  const t = useTranslations("auth.assessments"),
    c = useTranslations("auth.cms.common"),
    d = useTranslations("auth.cms.direct"),
    lib = useTranslations("auth.cms.library"),
    ts = useTranslations("auth.cms.status");
  const eventLabel = useTranslations("auth.cms.event");
  const access = usePublishingAccess(),
    errorText = useCmsError();
  const [rows, setRows] = useState<Row[]>([]),
    [busy, setBusy] = useState(true),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [editor, setEditor] = useState<{ source?: Row; copy?: boolean } | null>(null);
  const [preview, setPreview] = useState<Draft | null>(null),
    [history, setHistory] = useState<History | null>(null);
  const previewPanel = useRef<HTMLDivElement>(null);
  const historyPanel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (preview) previewPanel.current?.scrollIntoView({ block: "center" });
  }, [preview]);
  useEffect(() => {
    if (history && !affected) historyPanel.current?.scrollIntoView({ block: "center" });
  }, [history, affected]);
  const [search, setSearch] = useState(""),
    [filter, setFilter] = useState("");
  const reload = useCallback(
    (signal?: AbortSignal) => {
      const request = assessmentId
        ? read({ assessmentId }).then((result) => {
            if (signal?.aborted) return;
            setRows(result.items);
            setHistory(result);
            if (affected) {
              // Legacy assessments can lack a snapshot until their first edit.
              // A current row is an acceptable fallback only for the same revision.
              const reported = [...result.history, ...result.items].find(
                (h) => h.revisionId === affected,
              );
              setPreview(reported ?? null);
              if (!reported) setError(d("missingReportedRevision"));
            }
          })
        : collectPages((cursor) => read(cursor ? { cursor } : {})).then((items) => {
            if (!signal?.aborted) setRows(items);
          });
      return request
        .catch((e) => {
          if (!signal?.aborted) setError(errorText(e));
        })
        .finally(() => {
          if (!signal?.aborted) setBusy(false);
        });
    },
    [assessmentId, affected, d, errorText],
  );
  useEffect(() => {
    const controller = new AbortController();
    void reload(controller.signal);
    return () => controller.abort();
  }, [reload]);
  async function operate(row: Row, operation: string, edit = false, revisionNumber?: number) {
    if (busy) return;
    if (operation === "publish" && !window.confirm(d("confirm"))) return;
    if (operation === "discard" && !window.confirm(d("discardConfirm"))) return;
    const needsReason = ["unpublish", "archive", "release"].includes(operation);
    const reason = needsReason ? getReason(d("reason"), d("reasonError")) : null;
    if (needsReason && (!reason || (row.status === "published" && !window.confirm(d("remove")))))
      return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await manage({
        assessmentId: row.id,
        operation,
        expectedVersion: row.version,
        ...(reason ? { reason } : {}),
        ...(revisionNumber ? { revisionNumber } : {}),
      });
      setNotice(
        operation === "publish"
          ? lib("published")
          : operation === "unpublish"
            ? lib("unpublished")
            : operation === "archive"
              ? lib("archived")
              : operation === "discard"
                ? d("discarded")
                : operation === "release"
                  ? d("released")
                  : c("saved"),
      );
      setHistory(null);
      setPreview(null);
      if (edit) {
        const updated = (await read({ assessmentId: row.id })).items[0];
        if (updated) setEditor({ source: updated });
      }
      await reload();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  const visible = rows.filter(
    (r) =>
      (filter === "changes"
        ? r.status === "published" && r.working
        : !filter || r.status === filter) &&
      [r.titleEn, r.titleHi, r.working?.titleEn, r.createdBy, r.subjectId, r.curriculumId].some(
        (s) => s?.toLowerCase().includes(search.toLowerCase()),
      ),
  );
  const target = history?.items[0];
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-bold text-ink">{t("adminTitle")}</h2>
        {!assessmentId && access.canAuthor && !editor && (
          <Button onClick={() => setEditor({})}>{t("adminCreate")}</Button>
        )}
      </div>
      <AuthSuccessAlert message={notice} />
      <AuthErrorAlert message={error || access.error} />
      {error && (
        <Button
          variant="secondary"
          onClick={() => {
            setError("");
            setBusy(true);
            void reload();
          }}
        >
          {c("retry")}
        </Button>
      )}
      {busy && <p role="status">{c("loading")}</p>}
      {editor ? (
        <AssessmentEditor
          {...editor}
          close={(message) => {
            setEditor(null);
            setPreview(null);
            setHistory(null);
            setNotice(message ?? "");
            void reload();
          }}
        />
      ) : (
        <>
          {!assessmentId && (
            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <label>
                {c("search")}
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className={editorField}
                />
              </label>
              <label>
                {c("status")}
                <select
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  className={editorField}
                >
                  <option value="">{c("allStatuses")}</option>
                  {["draft", "published", "changes", "unpublished", "archived"].map((v) => (
                    <option key={v} value={v}>
                      {v === "changes" ? d("changesFilter") : ts(v)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          {!visible.length && !busy && <p className="text-sm text-muted">{t("noAssessments")}</p>}
          {visible.map((row) => {
            const live = row.status === "published",
              archived = row.status === "archived";
            const draft = row.working ?? row;
            return (
              <article
                key={row.id}
                className="space-y-2 rounded-lg border border-border bg-surface p-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="break-words font-bold">{draft.titleEn}</h3>
                  <StatusBadge status={row.status} />
                  {row.held && <strong className="text-danger">{d("hold")}</strong>}
                </div>
                <p className="text-xs text-ink-soft">
                  {row.boardId} · {c("classLabel", { grade: row.grade })} · {row.subjectId} ·{" "}
                  {row.createdBy.slice(0, 8)} · r{row.revisionNumber || 1}
                </p>
                {live && row.working && (
                  <p className="text-sm font-bold text-brand">{d("changes")}</p>
                )}
                <fieldset disabled={busy} className="flex min-w-0 flex-wrap gap-2">
                  <Button size="sm" variant="soft" onClick={() => setPreview(draft)}>
                    {row.working ? d("draft") : lib("preview")}
                  </Button>
                  {row.canAuthor && !archived && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setEditor({ source: row })}
                    >
                      {row.working ? d("continue") : c("edit")}
                    </Button>
                  )}
                  {row.canPublish && !archived && (!live || row.working) && (
                    <Button
                      size="sm"
                      onClick={() =>
                        row.status === "unpublished" && !row.working
                          ? setEditor({ source: row })
                          : void operate(row, "publish")
                      }
                    >
                      {d(live ? "update" : row.status === "unpublished" ? "republish" : "publish")}
                    </Button>
                  )}
                  {archived && row.canAuthor && (
                    <Button size="sm" onClick={() => void operate(row, "restore", true)}>
                      {lib("restore")}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      void read({ assessmentId: row.id })
                        .then(setHistory)
                        .catch((e) => setError(errorText(e)))
                    }
                  >
                    {d("history")}
                  </Button>
                  {row.canAuthor && (
                    <details>
                      <summary className="cursor-pointer rounded-lg border border-border px-3 py-2 text-sm font-semibold">
                        {lib("rowActions")}
                      </summary>
                      <div className="flex max-w-xs flex-col items-start">
                        {!row.held && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setEditor({ source: row, copy: true })}
                          >
                            {lib("duplicate")}
                          </Button>
                        )}
                        {row.held && row.canModerate && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => void operate(row, "release")}
                          >
                            {d("release")}
                          </Button>
                        )}
                        {live && row.working && (
                          <>
                            <Button variant="ghost" size="sm" onClick={() => setPreview(row)}>
                              {d("live")}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => void operate(row, "discard")}
                            >
                              {d("discard")}
                            </Button>
                          </>
                        )}
                        {live && row.canPublish && (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => void operate(row, "unpublish")}
                            >
                              {lib("unpublish")}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => void operate(row, "unpublish", true)}
                            >
                              {d("unpublishEdit")}
                            </Button>
                          </>
                        )}
                        {!archived && (!live || row.canPublish) && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void operate(row, "archive")}
                          >
                            {c("archive")}
                          </Button>
                        )}
                      </div>
                    </details>
                  )}
                </fieldset>
              </article>
            );
          })}
          {preview && (
            <div className="space-y-2" ref={previewPanel}>
              {affected && "revisionId" in preview && preview.revisionId === affected && (
                <h4 className="break-all font-bold">
                  {d("reportPreview")} · {affected}
                </h4>
              )}
              <AssessmentPreview draft={preview} />
              <Button variant="ghost" onClick={() => setPreview(null)}>
                {lib("closePreview")}
              </Button>
            </div>
          )}
          {history && target && (
            <div
              ref={historyPanel}
              className="space-y-2 rounded-lg border border-border bg-surface p-3 text-sm"
            >
              <h3 className="font-bold">{d("history")}</h3>
              {!history.history.length && (
                <p>
                  {target.publishedAt
                    ? target.titleEn + " · " + new Date(target.publishedAt).toLocaleString()
                    : d("noHistory")}
                </p>
              )}
              {history.history.map((h) => (
                <div className="flex flex-wrap items-center gap-2" key={h.revisionNumber}>
                  {h.revisionNumber === target.revisionNumber ? (
                    <StatusBadge status={target.status} />
                  ) : (
                    <Badge>{d("earlierRelease")}</Badge>
                  )}
                  <strong>
                    r{h.revisionNumber} · {h.titleEn}
                  </strong>{" "}
                  · {h.editedBy?.slice(0, 8)} ·{" "}
                  {h.createdAt && new Date(h.createdAt).toLocaleString()} ·{" "}
                  {h.publicationMethod === "direct" && <span>{d("directMethod")}</span>}
                  {h.publishedAt && new Date(h.publishedAt).toLocaleString()} {h.changeSummary}
                  <Button size="sm" variant="secondary" onClick={() => setPreview(h)}>
                    {lib("preview")}
                  </Button>
                  {target.canAuthor && !target.working && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void operate(target, "restore", true, h.revisionNumber)}
                    >
                      {d("previous")}
                    </Button>
                  )}
                </div>
              ))}
              {target.canModerate && (
                <>
                  <h4 className="font-semibold">{d("events")}</h4>
                  {history.events?.map((e, i) => (
                    <p className="break-all" key={i}>
                      {e.at && new Date(e.at).toLocaleString()} ·{" "}
                      {eventLabel.has(e.action) ? eventLabel(e.action) : e.action} · {e.revisionId}{" "}
                      · {e.actorUid} · {e.reason}
                    </p>
                  ))}
                </>
              )}
              <Button size="sm" variant="ghost" onClick={() => setHistory(null)}>
                {c("cancel")}
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
