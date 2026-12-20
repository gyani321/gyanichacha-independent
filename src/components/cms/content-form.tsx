"use client";

import {
  EditionStatus,
  editorField,
  initialDraft,
  publishLabel,
  saveContent,
  useDraftWarning,
  usePublishingAccess,
} from "./editor-tools";
import { parseYouTubeVideoId, isSafeHttpUrl } from "../../../functions/src/modules/cms/validate";
import { QuestionBuilder } from "./question-builder";
import { useCmsError } from "./use-cms-error";
import { useEffectEvent, useRef, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { AuthErrorAlert, AuthSuccessAlert, AuthTextInput } from "@/components/auth/auth-ui";
import { CurriculumCascade, LessonBlocks, UploadField, type LessonBlockData } from "./shared";
import { getFirebaseCapabilities } from "@/lib/firebase/capabilities";
import { getFirebaseEnvRecord } from "@/lib/firebase/config";
import { publishRevision, type ContentRevision } from "@/services/cms/cms-service";

/**
 * Unified CMS content form (Phase 5D/5E/5F). One component, type-driven
 * fields; all validation that matters happens server-side (this form only
 * collects input and surfaces server errors). Lesson blocks are structured
 * plain data — rendered as text, never HTML.
 */

type Block = LessonBlockData & { rows?: string[][] };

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
  onSaved?: (revisionId: string, published?: boolean) => void;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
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

export function ContentForm(props: Props) {
  if (props.type === "question") return <QuestionBuilder {...props} />;
  return <MaterialForm {...props} />;
}
function MaterialForm({
  type,
  revision: revisionProp,
  initialCurriculumId,
  initialChapterId,
  initialTopicId,
  hideCascade,
  duplicateOf,
  onSaved,
}: Props) {
  const t = useTranslations("auth.cms.form");
  const tc = useTranslations("auth.cms.common");
  const errorText = useCmsError();
  const access = usePublishingAccess(),
    d = useTranslations("auth.cms.direct"),
    builder = useTranslations("auth.cms.builder");
  const [pointer, setPointer] = useState(() => initialDraft(revisionProp));
  // A lost reply may hide a successful first save. Keep its identity through retries.
  const pending = useRef<string | null>(null);
  const saving = useRef(false);
  const [autosave, setAutosave] = useState(false);
  const [preview, setPreview] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const isEdit = Boolean(revisionProp);
  const revision = revisionProp ?? duplicateOf ?? null;

  const storageAvailable = getFirebaseCapabilities(getFirebaseEnvRecord()).storage;
  const [curriculumId, setCurriculumId] = useState(
    revision?.curriculumId ?? initialCurriculumId ?? "",
  );
  const [subjectId, setSubjectId] = useState(String(revision?.subjectId ?? ""));
  const [chapterId, setChapterId] = useState<string | null>(
    revision?.chapterId ?? initialChapterId ?? null,
  );
  const [topicId, setTopicId] = useState<string | null>(
    revision?.topicId ?? initialTopicId ?? null,
  );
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
    revision?.videoSourceType === "upload" ? "upload" : "external",
  );
  const [externalUrl, setExternalUrl] = useState(
    asString(revision?.externalUrl) ||
      (typeof revision?.externalVideoId === "string" && revision.externalVideoId
        ? `https://www.youtube.com/watch?v=${revision.externalVideoId}`
        : ""),
  );
  const resource = type === "note" || type === "resource";
  const [resourceKind, setResourceKind] = useState(
    asString(revision?.resourceKind) || (type === "note" ? "revision_notes" : "summary"),
  );
  const requiresFile = resource && ["pdf", "image", "worksheet", "diagram"].includes(resourceKind);
  const [blocks, setBlocks] = useState<Block[]>(() =>
    resource && (!Array.isArray(revision?.blocks) || !revision.blocks.length)
      ? []
      : hydrateBlocks(revision ?? null),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [descriptionHi, setDescriptionHi] = useState(asString(revision?.descriptionHi));
  const [tags, setTags] = useState(Array.isArray(revision?.tags) ? revision.tags.join(", ") : "");
  const [summary, setSummary] = useState(
    revisionProp?.status === "draft" ? asString(revisionProp.changeSummary) : "",
  );
  const [duration, setDuration] = useState(
    String((type === "video" ? revision?.durationSec : revision?.readingMinutes) ?? ""),
  );
  const [images, setImages] = useState<string[]>(() =>
    Array.isArray(revision?.imageAssetIds) ? revision.imageAssetIds.map(String) : [],
  );

  function buildPayload(): Record<string, unknown> {
    const base: Record<string, unknown> = {
      type,
      subjectId: subjectId || undefined,
      curriculumId,
      chapterId,
      topicId,
      titleEn: titleEn.trim(),
      titleHi: titleHi.trim() || undefined,
      descriptionEn: descriptionEn.trim() || undefined,
      descriptionHi,
      tags: tags
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean),
      changeSummary: summary,
      ...(duration
        ? type === "video"
          ? { durationSec: Number(duration) }
          : { readingMinutes: Number(duration) }
        : {}),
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
    if (type === "lesson" || resource) {
      // Strip undefined fields per block (callable transport nulls them,
      // which the strict block schema would reject).
      base.blocks = blocks.map((b) => {
        const clean: Record<string, unknown> = { type: b.type };
        if (b.type === "list") clean.items = (b.items ?? []).filter((s) => s.trim() !== "");
        else if (b.type === "table")
          clean.rows = (b.rows ?? []).filter((r) => r.some((c) => c.trim() !== ""));
        else if (b.type === "link") {
          if (b.text?.trim()) clean.text = b.text.trim();
          if (b.href?.trim()) clean.href = b.href.trim();
        } else {
          if (b.text?.trim()) clean.text = b.text;
          if (b.type === "heading") clean.level = b.level ?? 2;
        }
        return clean;
      });
      if (type === "lesson") base.imageAssetIds = images;
    }
    return base;
  }

  const payload = buildPayload(),
    body = JSON.stringify(payload);
  const [savedBody, setSavedBody] = useState(body);
  const dirty = body !== savedBody;
  useDraftWarning(dirty);
  const mayPublish = revisionProp ? revisionProp.canPublish : access.canPublish;
  async function save(mode: "draft" | "auto" | "publish") {
    if (saving.current) return;
    const publishing = mode === "publish";
    if (!titleEn.trim() || !curriculumId) {
      setError(!titleEn.trim() ? t("titleEn") : tc("selectCurriculum"));
      return;
    }
    if (publishing) {
      if (ownership.trim().length < 10) {
        setError(t("ownershipHint"));
        formRef.current?.querySelector<HTMLTextAreaElement>("[name=ownership]")?.focus();
        return;
      }
      if (type === "video" && videoSource === "external" && !parseYouTubeVideoId(externalUrl)) {
        setError(t("youtubeHint"));
        formRef.current?.querySelector<HTMLInputElement>("#cms-video-url")?.focus();
        return;
      }
      if ((requiresFile || (type === "video" && videoSource === "upload")) && !assetId) {
        setError(
          storageAvailable
            ? t(type === "video" ? "videoFile" : "resourceFile")
            : tc("uploadSparkNote"),
        );
        return;
      }
      if (
        (type === "lesson" || resource) &&
        ((!blocks.length &&
          (type === "lesson" || (!assetId && !descriptionEn.trim() && !descriptionHi.trim()))) ||
          blocks.some((b) =>
            b.type === "link"
              ? !isSafeHttpUrl(b.href ?? "")
              : b.type === "list"
                ? !b.items?.some((i) => i.trim())
                : b.type === "table"
                  ? !b.rows?.some((r) => r.some((c) => c.trim()))
                  : !b.text?.trim(),
          ))
      ) {
        setError(d("missing"));
        return;
      }
      if (!window.confirm(d("confirm"))) return;
    }
    saving.current = true;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      let next = pointer;
      if (dirty || !pointer.revisionId || (!lastSavedAt && revisionProp?.status !== "draft")) {
        pending.current ??= crypto.randomUUID();
        next = await saveContent(pointer, payload, pending.current);
        pending.current = null;
        setPointer(next);
        setSavedBody(body);
        setLastSavedAt(new Date().toISOString());
      }
      if (publishing) await publishRevision(next.revisionId, next.version);
      setNotice(publishing ? d("publish") + " ✓" : d("saved"));
      if (mode !== "auto") onSaved?.(next.revisionId, publishing);
    } catch (caught) {
      setAutosave(false);
      setError(errorText(caught));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  const auto = useEffectEvent(() => {
    void save("auto");
  });
  useEffect(() => {
    if (!autosave || !dirty || busy || !titleEn.trim() || !curriculumId) return;
    const timer = window.setTimeout(() => auto(), 20000);
    return () => window.clearTimeout(timer);
  }, [autosave, dirty, busy, body, titleEn, curriculumId]);
  function move(i: number, direction: number) {
    const next = [...blocks];
    next.splice(i + direction, 0, ...next.splice(i, 1));
    setBlocks(next);
  }
  const selectClass =
    "min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm font-semibold text-ink";

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void save("draft");
      }}
      className="space-y-5"
      aria-busy={busy}
    >
      <fieldset disabled={busy} className="min-w-0 space-y-5">
        <EditionStatus revision={revisionProp} dirty={dirty} savedAt={lastSavedAt} />
        <AuthErrorAlert message={access.error} />
        <AuthSuccessAlert message={notice} />

        {hideCascade ? null : (
          <CurriculumCascade
            onSubject={setSubjectId}
            subjectId={subjectId}
            locked={isEdit || !!pointer.revisionId}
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
            maxLength={300}
            label={t("titleEn") + " *"}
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
        <label className="block text-sm font-semibold text-ink-soft">
          {t("descriptionEn")}
          <textarea
            id="cms-desc"
            rows={2}
            maxLength={2000}
            className={editorField}
            value={descriptionEn}
            onChange={(e) => setDescriptionEn(e.target.value)}
          />
        </label>

        <details>
          <summary className="cursor-pointer text-sm font-bold text-ink">
            {t("advancedSettings")}
          </summary>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <AuthTextInput
              id="cms-title-hi"
              label={t("titleHi")}
              value={titleHi}
              onChange={(e) => setTitleHi(e.target.value)}
            />
            <AuthTextInput
              id="cms-desc-hi"
              label={d("descHi")}
              value={descriptionHi}
              maxLength={2000}
              onChange={(e) => setDescriptionHi(e.target.value)}
            />
            <AuthTextInput
              id="cms-tags"
              label={d("tags")}
              value={tags}
              onChange={(e) => setTags(e.target.value)}
            />
            <AuthTextInput
              id="cms-duration"
              type="number"
              min={0}
              label={d(type === "video" ? "duration" : "minutes")}
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
            />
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
                {storageAvailable || videoSource === "upload" ? (
                  <option value="upload">{t("videoUpload")}</option>
                ) : null}
              </select>
              {!storageAvailable ? (
                <span className="mt-1 block text-xs font-normal text-muted">
                  {tc("uploadSparkNote")}
                </span>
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
                  : resourceKind === "pdf"
                    ? "application/pdf"
                    : "application/pdf,image/png,image/jpeg,image/webp"
              }
              onUploaded={setAssetId}
              disabled={busy}
            />
            {assetId && (
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-semibold text-muted">{t("assetReady")}</p>
                <Button type="button" size="sm" variant="ghost" onClick={() => setAssetId(null)}>
                  {t("detachFile")}
                </Button>
              </div>
            )}
          </div>
        ) : null}

        {type === "lesson" || resource ? (
          <div className="space-y-3">
            <p className="text-sm font-bold text-ink">
              {resource ? d("material") : t("lessonBlocks")}
            </p>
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
                    {["heading", "paragraph", "list", "quote", "code", "math", "table", "link"].map(
                      (kind) => (
                        <option key={kind} value={kind}>
                          {d(kind)}
                        </option>
                      ),
                    )}
                  </select>
                  {block.type === "heading" ? (
                    <select
                      aria-label={t("headingLevel")}
                      className="min-h-11 rounded-lg border border-border bg-surface px-2 text-sm font-semibold text-ink"
                      value={block.level ?? 2}
                      onChange={(e) =>
                        setBlocks((prev) =>
                          prev.map((b, j) =>
                            j === i ? { ...b, level: Number(e.target.value) } : b,
                          ),
                        )
                      }
                    >
                      <option value={2}>H2</option>
                      <option value={3}>H3</option>
                    </select>
                  ) : null}
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={builder("up")}
                    disabled={!i}
                    onClick={() => move(i, -1)}
                  >
                    ↑
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={builder("down")}
                    disabled={i === blocks.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    ↓
                  </Button>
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
                              ? {
                                  ...b,
                                  items: e.target.value.split(/\r?\n/),
                                }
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
                      value={(block.rows ?? []).map((row) => row.join("|")).join("\n")}
                      onChange={(e) =>
                        setBlocks((prev) =>
                          prev.map((b, j) =>
                            j === i
                              ? {
                                  ...b,
                                  rows: e.target.value
                                    .split(/\r?\n/)
                                    .map((line) => line.split("|")),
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
            {type === "lesson" && (
              <>
                {images.map((image, i) => (
                  <Button
                    key={image + i}
                    variant="ghost"
                    onClick={() => setImages(images.filter((_, j) => j !== i))}
                  >
                    {t("removeBlock")} · {t("lessonImage")} {i + 1}
                  </Button>
                ))}
                <UploadField
                  label={t("lessonImage")}
                  accept="image/png,image/jpeg,image/webp"
                  onUploaded={(id) => setImages((prev) => [...prev, id])}
                  disabled={busy}
                />
              </>
            )}
          </div>
        ) : null}

        <label className="block text-sm font-semibold text-ink-soft">
          {t("ownershipDeclaration")} *
          <textarea
            name="ownership"
            minLength={10}
            maxLength={1000}
            required
            rows={3}
            className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink"
            value={ownership}
            onChange={(e) => setOwnership(e.target.value)}
            placeholder={t("ownershipHint")}
          />
        </label>

        <label className="block text-sm font-semibold">
          {d("summary")}
          <input
            className={editorField}
            value={summary}
            maxLength={500}
            onChange={(e) => setSummary(e.target.value)}
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={autosave}
            onChange={(e) => setAutosave(e.target.checked)}
          />
          {d("autosave")}
        </label>
        {preview && (
          <section className="space-y-3 rounded-xl border border-border p-4 break-words">
            <h3 className="font-display text-xl text-brand">
              {(language === "hi" && titleHi) || titleEn}
            </h3>
            <p className="whitespace-pre-wrap">
              {(language === "hi" && descriptionHi) || descriptionEn}
            </p>
            {(type === "lesson" || resource) && <LessonBlocks blocks={blocks} />}
            {type === "video" && parseYouTubeVideoId(externalUrl) && (
              <a
                className="text-brand underline"
                target="_blank"
                rel="noopener noreferrer"
                href={externalUrl}
              >
                {t("videoExternal")}
              </a>
            )}
            {(type === "note" || type === "resource") && <p>{resourceKind}</p>}
            {assetId && <p>{t("assetReady")}</p>}
          </section>
        )}
        <AuthErrorAlert message={error} />
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" variant="secondary">
            {busy ? tc("loading") : d("save")}
          </Button>
          <Button variant="soft" aria-expanded={preview} onClick={() => setPreview(!preview)}>
            {t("previewTitle")}
          </Button>
          {mayPublish && (
            <Button onClick={() => void save("publish")}>{d(publishLabel(revisionProp))}</Button>
          )}
          {dirty && (
            <span className="text-xs font-semibold text-warning">{t("unsavedChanges")}</span>
          )}
        </div>
      </fieldset>
    </form>
  );
}
