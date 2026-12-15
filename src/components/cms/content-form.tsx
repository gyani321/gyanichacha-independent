"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { AuthErrorAlert, AuthSuccessAlert, AuthTextInput } from "@/components/auth/auth-ui";
import { CurriculumCascade, LessonBlocks, UploadField, type LessonBlockData } from "./shared";
import { getFirebaseCapabilities } from "@/lib/firebase/capabilities";
import { getFirebaseEnvRecord } from "@/lib/firebase/config";
import {
  accountErrorCode,
  createContentRevision,
  submitContentForReview,
  updateContentRevision,
  type ContentRevision,
} from "@/services/cms/cms-service";

/**
 * Unified CMS content form (Phase 5D/5E/5F). One component, type-driven
 * fields; all validation that matters happens server-side (this form only
 * collects input and surfaces server errors). Lesson blocks are structured
 * plain data — rendered as text, never HTML.
 */

type Block = LessonBlockData & { rows?: string[][] };

const QUESTION_TYPES = [
  "single_mcq",
  "multiple_mcq",
  "true_false",
  "numerical",
  "fill_blank",
  "short_answer",
  "long_answer",
] as const;

interface Props {
  type: string;
  revision?: ContentRevision | null;
  /** Answer-key fields for question edits (from getContentRevision; authorized roles only). */
  answerKey?: Record<string, unknown> | null;
  /** Preset academic context (e.g. opened from a Curriculum Explorer topic). */
  initialCurriculumId?: string;
  initialChapterId?: string | null;
  initialTopicId?: string | null;
  /** Hide the cascade when the parent context is already fixed. */
  hideCascade?: boolean;
  /** Prefill from an existing revision but SAVE AS NEW (duplicate draft flow). */
  duplicateOf?: ContentRevision | null;
  onSaved?: (revisionId: string) => void;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asNumberString(value: unknown): string {
  return typeof value === "number" ? String(value) : "";
}

function hydrateBlocks(revision: ContentRevision | null | undefined): Block[] {
  const raw = revision?.blocks;
  if (!Array.isArray(raw) || raw.length === 0) return [{ type: "paragraph", text: "" }];
  return raw.map((b) => {
    const block = b as LessonBlockData;
    return {
      type: block.type || "paragraph",
      text: block.text ?? "",
      level: block.level,
      items: block.items ?? [],
      rows: (block.rows ?? []).map((row) => [...row]),
      href: block.href ?? "",
    };
  });
}

export function ContentForm({ type, revision: revisionProp, answerKey, initialCurriculumId, initialChapterId, initialTopicId, hideCascade, duplicateOf, onSaved }: Props) {
  const t = useTranslations("auth.cms.form");
  const tc = useTranslations("auth.cms.common");
  const te = useTranslations("auth.errors");
  const isEdit = Boolean(revisionProp);
  const revision = revisionProp ?? duplicateOf ?? null;

  const storageAvailable = getFirebaseCapabilities(getFirebaseEnvRecord()).storage;
  const [curriculumId, setCurriculumId] = useState(revision?.curriculumId ?? initialCurriculumId ?? "");
  const [chapterId, setChapterId] = useState<string | null>(revision?.chapterId ?? initialChapterId ?? null);
  const [topicId, setTopicId] = useState<string | null>(revision?.topicId ?? initialTopicId ?? null);
  const [titleEn, setTitleEn] = useState(revision?.titleEn ?? "");
  const [titleHi, setTitleHi] = useState(revision?.titleHi ?? "");
  const [descriptionEn, setDescriptionEn] = useState(
    typeof revision?.descriptionEn === "string" ? revision.descriptionEn : "",
  );
  const [language, setLanguage] = useState(
    typeof revision?.language === "string" ? revision.language : "en",
  );
  const [difficulty, setDifficulty] = useState(asString(revision?.difficulty));
  const [ownership, setOwnership] = useState(
    typeof revision?.ownershipDeclaration === "string" ? revision.ownershipDeclaration : "",
  );
  const [assetId, setAssetId] = useState<string | null>(
    typeof revision?.assetId === "string" ? revision.assetId : null,
  );
  const [videoSource, setVideoSource] = useState<"upload" | "external">(
    storageAvailable && revision?.videoSourceType === "upload" ? "upload" : "external",
  );
  const [externalUrl, setExternalUrl] = useState(
    typeof revision?.externalVideoId === "string" && revision.externalVideoId
      ? `https://www.youtube.com/watch?v=${revision.externalVideoId}`
      : "",
  );
  const [resourceKind, setResourceKind] = useState(asString(revision?.resourceKind) || "pdf");
  const [blocks, setBlocks] = useState<Block[]>(() => hydrateBlocks(revision ?? null));
  const [questionType, setQuestionType] = useState<string>(asString(revision?.questionType) || "single_mcq");
  const [statementEn, setStatementEn] = useState(asString(revision?.statementEn));
  const [statementHi, setStatementHi] = useState(asString(revision?.statementHi));
  const [options, setOptions] = useState<{ id: string; labelEn: string }[]>(() => {
    const raw = revision?.options;
    if (Array.isArray(raw) && raw.length > 0) {
      return raw.map((o) => {
        const opt = o as { id?: unknown; labelEn?: unknown };
        return { id: asString(opt.id) || "a", labelEn: asString(opt.labelEn) };
      });
    }
    return [
      { id: "a", labelEn: "" },
      { id: "b", labelEn: "" },
    ];
  });
  const [correctIds, setCorrectIds] = useState<string[]>(() =>
    Array.isArray(answerKey?.correctOptionIds)
      ? (answerKey.correctOptionIds as unknown[]).filter((v): v is string => typeof v === "string")
      : [],
  );
  const [correctBool, setCorrectBool] = useState(answerKey?.correctBoolean === false ? "false" : "true");
  const [acceptedNumeric, setAcceptedNumeric] = useState(asNumberString(answerKey?.acceptedNumeric));
  const [tolerance, setTolerance] = useState(asNumberString(answerKey?.tolerance));
  const [acceptedAnswers, setAcceptedAnswers] = useState(() =>
    Array.isArray(answerKey?.acceptedAnswers)
      ? (answerKey.acceptedAnswers as unknown[]).filter((v): v is string => typeof v === "string").join(", ")
      : "",
  );
  const [modelAnswer, setModelAnswer] = useState(asString(answerKey?.modelAnswer));
  const [explanation, setExplanation] = useState(asString(revision?.explanationEn));
  const [marks, setMarks] = useState(asNumberString(revision?.suggestedMarks) || "1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [savedRevisionId, setSavedRevisionId] = useState<string | null>(revisionProp?.id ?? null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  // Unsaved-changes protection: warn on tab close/navigation away mid-edit.
  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  function markDirty() {
    setDirty(true);
  }

  function buildPayload(): Record<string, unknown> {
    const base: Record<string, unknown> = {
      type,
      curriculumId,
      chapterId,
      topicId,
      titleEn: titleEn.trim(),
      titleHi: titleHi.trim() || undefined,
      descriptionEn: descriptionEn.trim() || undefined,
      language,
      ownershipDeclaration: ownership.trim(),
      ...(difficulty ? { difficulty } : {}),
    };
    if (type === "video") {
      base.videoSourceType = videoSource;
      if (videoSource === "upload") base.assetId = assetId;
      else base.externalUrl = externalUrl.trim();
    }
    if (type === "note" || type === "resource") {
      base.resourceKind = resourceKind;
      base.assetId = assetId;
    }
    if (type === "lesson") {
      // Strip undefined fields per block (callable transport nulls them,
      // which the strict block schema would reject).
      base.blocks = blocks.map((b) => {
        const clean: Record<string, unknown> = { type: b.type };
        if (b.type === "list") clean.items = (b.items ?? []).filter((s) => s.trim() !== "");
        else if (b.type === "table") clean.rows = (b.rows ?? []).filter((r) => r.some((c) => c.trim() !== ""));
        else if (b.type === "link") {
          if (b.text?.trim()) clean.text = b.text.trim();
          if (b.href?.trim()) clean.href = b.href.trim();
        } else {
          if (b.text?.trim()) clean.text = b.text;
          if (b.type === "heading") clean.level = b.level ?? 2;
        }
        return clean;
      });
      if (assetId) base.imageAssetIds = [assetId];
    }
    if (type === "question") {
      base.questionType = questionType;
      base.statementEn = statementEn.trim();
      base.statementHi = statementHi.trim() || undefined;
      base.suggestedMarks = Number(marks) || 1;
      base.explanationEn = explanation.trim() || undefined;
      if (questionType === "single_mcq" || questionType === "multiple_mcq") {
        base.options = options.filter((o) => o.labelEn.trim());
        base.correctOptionIds = correctIds;
      }
      if (questionType === "true_false") base.correctBoolean = correctBool === "true";
      if (questionType === "numerical") {
        base.acceptedNumeric = Number(acceptedNumeric);
        if (tolerance) base.tolerance = Number(tolerance);
      }
      if (questionType === "fill_blank") {
        base.acceptedAnswers = acceptedAnswers
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
      }
      if (questionType === "short_answer" || questionType === "long_answer") {
        base.modelAnswer = modelAnswer.trim();
      }
    }
    return base;
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const payload = buildPayload();
      if (isEdit && revision) {
        await updateContentRevision({ ...payload, revisionId: revision.id });
        setNotice(tc("saved"));
        onSaved?.(revision.id);
      } else {
        const created = await createContentRevision(payload);
        setSavedRevisionId(created.revisionId);
        setNotice(tc("saved"));
        onSaved?.(created.revisionId);
      }
      setDirty(false);
      setLastSavedAt(new Date().toLocaleTimeString());
    } catch (caught) {
      const code = accountErrorCode(caught);
      const message = caught instanceof Error ? caught.message : "";
      setError(
        message && message.length < 240 && !message.startsWith("FirebaseError")
          ? message
          : code === "invalid-argument" || code === "failed-precondition"
            ? t("serverValidation")
            : te("unknown"),
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitForReview() {
    if (!savedRevisionId) return;
    setBusy(true);
    setError(null);
    try {
      await submitContentForReview(savedRevisionId);
      setNotice(t("submitted"));
    } catch {
      setError(te("unknown"));
    } finally {
      setBusy(false);
    }
  }

  const selectClass =
    "min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm font-semibold text-ink";

  return (
    <form onSubmit={handleSave} onChange={markDirty} className="space-y-5" aria-busy={busy}>
      <AuthErrorAlert message={error} />
      <AuthSuccessAlert message={notice} />

      {hideCascade ? null : (
        <CurriculumCascade
          curriculumId={curriculumId}
          chapterId={chapterId}
          topicId={topicId}
          onCurriculum={setCurriculumId}
          onChapter={setChapterId}
          onTopic={setTopicId}
          required
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <AuthTextInput
          id="cms-title-en"
          label={t("titleEn")}
          value={titleEn}
          onChange={(e) => setTitleEn(e.target.value)}
          required
        />
        <label className="block text-sm font-semibold text-ink-soft">
          {t("language")}
          <select
            className={`${selectClass} mt-1`}
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी</option>
            <option value="mr">मराठी</option>
            <option value="gu">ગુજરાતી</option>
          </select>
        </label>
      </div>
      {type === "video" ? (
        <AuthTextInput
          id="cms-desc"
          label={t("descriptionEn")}
          value={descriptionEn}
          onChange={(e) => setDescriptionEn(e.target.value)}
        />
      ) : null}

      <details>
        <summary className="cursor-pointer text-sm font-bold text-ink">{t("advancedSettings")}</summary>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <AuthTextInput
            id="cms-title-hi"
            label={t("titleHi")}
            value={titleHi}
            onChange={(e) => setTitleHi(e.target.value)}
          />
          {type !== "video" ? (
            <AuthTextInput
              id="cms-desc"
              label={t("descriptionEn")}
              value={descriptionEn}
              onChange={(e) => setDescriptionEn(e.target.value)}
            />
          ) : null}
          <label className="block text-sm font-semibold text-ink-soft">
            {t("difficulty")}
            <select
              className={`${selectClass} mt-1`}
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
            >
              <option value="">{t("difficultyNone")}</option>
              <option value="foundation">{t("diffFoundation")}</option>
              <option value="intermediate">{t("diffIntermediate")}</option>
              <option value="advanced">{t("diffAdvanced")}</option>
            </select>
          </label>
        </div>
      </details>

      {type === "video" ? (
        <div className="space-y-3">
          <label className="block text-sm font-semibold text-ink-soft">
            {t("videoSource")}
            <select
              className={`${selectClass} mt-1`}
              value={videoSource}
              onChange={(e) => setVideoSource(e.target.value as "upload" | "external")}
            >
              <option value="external">{t("videoExternal")}</option>
              {storageAvailable ? <option value="upload">{t("videoUpload")}</option> : null}
            </select>
            {!storageAvailable ? (
              <span className="mt-1 block text-xs font-normal text-muted">{tc("uploadSparkNote")}</span>
            ) : null}
          </label>
          {videoSource === "external" ? (
            <AuthTextInput
              id="cms-video-url"
              label={t("youtubeUrl")}
              type="url"
              value={externalUrl}
              onChange={(e) => setExternalUrl(e.target.value)}
              hint={t("youtubeHint")}
            />
          ) : (
            <UploadField
              label={t("videoFile")}
              accept="video/mp4,video/webm"
              onUploaded={setAssetId}
              disabled={busy}
            />
          )}
          {videoSource === "upload" && assetId ? (
            <p className="text-xs font-semibold text-muted">{t("assetReady")}</p>
          ) : null}
        </div>
      ) : null}

      {type === "note" || type === "resource" ? (
        <div className="space-y-3">
          <label className="block text-sm font-semibold text-ink-soft">
            {t("resourceKind")}
            <select
              className={`${selectClass} mt-1`}
              value={resourceKind}
              onChange={(e) => setResourceKind(e.target.value)}
            >
              <option value="pdf">PDF</option>
              <option value="image">{t("kindImage")}</option>
              <option value="worksheet">{t("kindWorksheet")}</option>
              <option value="diagram">{t("kindDiagram")}</option>
              <option value="revision_notes">{t("kindRevision")}</option>
              <option value="formula_sheet">{t("kindFormula")}</option>
              <option value="summary">{t("kindSummary")}</option>
            </select>
          </label>
          <UploadField
            label={t("resourceFile")}
            accept={
              resourceKind === "image"
                ? "image/png,image/jpeg,image/webp"
                : "application/pdf,image/png,image/jpeg,image/webp"
            }
            onUploaded={setAssetId}
            disabled={busy}
          />
          {assetId ? <p className="text-xs font-semibold text-muted">{t("assetReady")}</p> : null}
        </div>
      ) : null}

      {type === "lesson" ? (
        <div className="space-y-3">
          <p className="text-sm font-bold text-ink">{t("lessonBlocks")}</p>
          {blocks.map((block, i) => (
            <div key={i} className="space-y-2 rounded-xl border border-border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label={t("blockType")}
                  className="min-h-11 rounded-lg border border-border bg-surface px-2 text-sm font-semibold text-ink"
                  value={block.type}
                  onChange={(e) =>
                    setBlocks((prev) =>
                      prev.map((b, j) => (j === i ? { ...b, type: e.target.value } : b)),
                    )
                  }
                >
                  {["heading", "paragraph", "list", "quote", "code", "math", "table", "link"].map((kind) => (
                    <option key={kind} value={kind}>
                      {kind}
                    </option>
                  ))}
                </select>
                {block.type === "heading" ? (
                  <select
                    aria-label={t("headingLevel")}
                    className="min-h-11 rounded-lg border border-border bg-surface px-2 text-sm font-semibold text-ink"
                    value={block.level ?? 2}
                    onChange={(e) =>
                      setBlocks((prev) =>
                        prev.map((b, j) => (j === i ? { ...b, level: Number(e.target.value) } : b)),
                      )
                    }
                  >
                    <option value={2}>H2</option>
                    <option value={3}>H3</option>
                  </select>
                ) : null}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setBlocks((prev) => prev.filter((_, j) => j !== i))}
                >
                  {t("removeBlock")}
                </Button>
              </div>
              {block.type === "list" ? (
                <label className="block text-sm font-semibold text-ink-soft">
                  {t("blockText")}
                  <textarea
                    aria-label={t("blockText")}
                    rows={4}
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink"
                    value={(block.items ?? []).join("\n")}
                    onChange={(e) =>
                      setBlocks((prev) =>
                        prev.map((b, j) =>
                          j === i
                            ? { ...b, items: e.target.value.split(/\r?\n/).filter((s) => s.trim() !== "") }
                            : b,
                        ),
                      )
                    }
                    placeholder={t("listItemsHint")}
                  />
                </label>
              ) : block.type === "table" ? (
                <label className="block text-sm font-semibold text-ink-soft">
                  {t("blockText")}
                  <textarea
                    aria-label={t("blockText")}
                    rows={4}
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 font-mono text-sm text-ink"
                    value={(block.rows ?? []).map((row) => row.join(" | ")).join("\n")}
                    onChange={(e) =>
                      setBlocks((prev) =>
                        prev.map((b, j) =>
                          j === i
                            ? {
                                ...b,
                                rows: e.target.value
                                  .split(/\r?\n/)
                                  .filter((line) => line.trim() !== "")
                                  .map((line) => line.split("|").map((cell) => cell.trim())),
                              }
                            : b,
                        ),
                      )
                    }
                    placeholder={t("tableHint")}
                  />
                </label>
              ) : block.type === "link" ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="block text-sm font-semibold text-ink-soft">
                    {t("linkText")}
                    <input
                      aria-label={t("linkText")}
                      className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink"
                      value={block.text ?? ""}
                      onChange={(e) =>
                        setBlocks((prev) =>
                          prev.map((b, j) => (j === i ? { ...b, text: e.target.value } : b)),
                        )
                      }
                    />
                  </label>
                  <label className="block text-sm font-semibold text-ink-soft">
                    {t("linkUrl")}
                    <input
                      aria-label={t("linkUrl")}
                      type="url"
                      className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink"
                      value={block.href ?? ""}
                      onChange={(e) =>
                        setBlocks((prev) =>
                          prev.map((b, j) => (j === i ? { ...b, href: e.target.value } : b)),
                        )
                      }
                    />
                  </label>
                </div>
              ) : (
                <textarea
                  aria-label={t("blockText")}
                  rows={3}
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink"
                  value={block.text ?? ""}
                  onChange={(e) =>
                    setBlocks((prev) =>
                      prev.map((b, j) => (j === i ? { ...b, text: e.target.value } : b)),
                    )
                  }
                />
              )}
            </div>
          ))}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setBlocks((prev) => [...prev, { type: "paragraph", text: "" }])}
          >
            {t("addBlock")}
          </Button>
          <details className="rounded-xl border border-border bg-surface-muted/40 p-3">
            <summary className="cursor-pointer text-sm font-bold text-ink">{t("previewTitle")}</summary>
            <div className="mt-3">
              <LessonBlocks blocks={blocks} />
            </div>
          </details>
          <UploadField
            label={t("lessonImage")}
            accept="image/png,image/jpeg,image/webp"
            onUploaded={setAssetId}
            disabled={busy}
          />
        </div>
      ) : null}

      {type === "question" ? (
        <div className="space-y-3">
          <label className="block text-sm font-semibold text-ink-soft">
            {t("questionType")}
            <select
              className={`${selectClass} mt-1`}
              value={questionType}
              onChange={(e) => setQuestionType(e.target.value)}
            >
              {QUESTION_TYPES.map((qt) => (
                <option key={qt} value={qt}>
                  {qt.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </label>
          <AuthTextInput
            id="cms-q-en"
            label={t("statementEn")}
            value={statementEn}
            onChange={(e) => setStatementEn(e.target.value)}
            required
          />
          <AuthTextInput
            id="cms-q-hi"
            label={t("statementHi")}
            value={statementHi}
            onChange={(e) => setStatementHi(e.target.value)}
          />
          {questionType === "single_mcq" || questionType === "multiple_mcq" ? (
            <div className="space-y-2">
              <p className="text-sm font-bold text-ink">{t("options")}</p>
              {options.map((option, i) => (
                <div key={option.id} className="flex items-center gap-2">
                  <input
                    type={questionType === "single_mcq" ? "radio" : "checkbox"}
                    name="correct-option"
                    checked={correctIds.includes(option.id)}
                    onChange={(e) => {
                      if (questionType === "single_mcq") {
                        setCorrectIds(e.target.checked ? [option.id] : []);
                      } else {
                        setCorrectIds((prev) =>
                          e.target.checked
                            ? [...prev, option.id]
                            : prev.filter((id) => id !== option.id),
                        );
                      }
                    }}
                    aria-label={t("markCorrect")}
                  />
                  <input
                    aria-label={`${t("option")} ${i + 1}`}
                    className="min-h-11 flex-1 rounded-lg border border-border bg-surface px-3 text-sm text-ink"
                    value={option.labelEn}
                    onChange={(e) =>
                      setOptions((prev) =>
                        prev.map((o, j) => (j === i ? { ...o, labelEn: e.target.value } : o)),
                      )
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setOptions((prev) => prev.filter((_, j) => j !== i))}
                  >
                    {t("removeBlock")}
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() =>
                  setOptions((prev) => [
                    ...prev,
                    { id: String.fromCharCode(97 + prev.length), labelEn: "" },
                  ])
                }
              >
                {t("addOption")}
              </Button>
            </div>
          ) : null}
          {questionType === "true_false" ? (
            <label className="block text-sm font-semibold text-ink-soft">
              {t("correctAnswer")}
              <select
                className={`${selectClass} mt-1`}
                value={correctBool}
                onChange={(e) => setCorrectBool(e.target.value)}
              >
                <option value="true">True</option>
                <option value="false">False</option>
              </select>
            </label>
          ) : null}
          {questionType === "numerical" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <AuthTextInput
                id="cms-q-num"
                label={t("acceptedNumeric")}
                type="number"
                value={acceptedNumeric}
                onChange={(e) => setAcceptedNumeric(e.target.value)}
              />
              <AuthTextInput
                id="cms-q-tol"
                label={t("tolerance")}
                type="number"
                value={tolerance}
                onChange={(e) => setTolerance(e.target.value)}
              />
            </div>
          ) : null}
          {questionType === "fill_blank" ? (
            <AuthTextInput
              id="cms-q-fill"
              label={t("acceptedAnswers")}
              value={acceptedAnswers}
              onChange={(e) => setAcceptedAnswers(e.target.value)}
              hint={t("acceptedAnswersHint")}
            />
          ) : null}
          {questionType === "short_answer" || questionType === "long_answer" ? (
            <AuthTextInput
              id="cms-q-model"
              label={t("modelAnswer")}
              value={modelAnswer}
              onChange={(e) => setModelAnswer(e.target.value)}
            />
          ) : null}
          <AuthTextInput
            id="cms-q-expl"
            label={t("explanation")}
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
          />
          <AuthTextInput
            id="cms-q-marks"
            label={t("marks")}
            type="number"
            value={marks}
            onChange={(e) => setMarks(e.target.value)}
          />
        </div>
      ) : null}

      <label className="block text-sm font-semibold text-ink-soft">
        {t("ownershipDeclaration")}
        <textarea
          required
          rows={3}
          className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink"
          value={ownership}
          onChange={(e) => setOwnership(e.target.value)}
          placeholder={t("ownershipHint")}
        />
      </label>

      {type === "question" ? (
        <details className="rounded-xl border border-border bg-surface-muted/40 p-3">
          <summary className="cursor-pointer text-sm font-bold text-ink">{t("questionPreview")}</summary>
          <div className="mt-3 space-y-2 text-sm leading-6 text-ink-soft">
            <p className="font-semibold text-ink">{statementEn || "—"}</p>
            {statementHi ? <p>{statementHi}</p> : null}
            {(questionType === "single_mcq" || questionType === "multiple_mcq") && options.length > 0 ? (
              <ul className="list-disc pl-5">
                {options.filter((o) => o.labelEn.trim()).map((o) => (
                  <li key={o.id}>{o.labelEn}</li>
                ))}
              </ul>
            ) : null}
          </div>
        </details>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="lg" disabled={busy}>
          {busy ? tc("loading") : tc("saveDraft")}
        </Button>
        {dirty ? (
          <span role="status" className="text-xs font-semibold text-warning">{t("unsavedChanges")}</span>
        ) : lastSavedAt ? (
          <span role="status" className="text-xs font-semibold text-success">{t("lastSaved", { time: lastSavedAt })}</span>
        ) : null}
        {savedRevisionId ? (
          <Button
            type="button"
            variant="secondary"
            size="lg"
            disabled={busy}
            onClick={() => void handleSubmitForReview()}
          >
            {t("submitForReview")}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
