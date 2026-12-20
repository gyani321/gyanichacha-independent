"use client";
import {
  EditionStatus,
  initialDraft,
  publishLabel,
  saveContent,
  useDraftWarning,
  usePublishingAccess,
} from "./editor-tools";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  publishRevision,
  submitContentForReview,
  type ContentRevision,
} from "@/services/cms/cms-service";
import { QUESTION_TYPES, type QuestionOption } from "../../../functions/src/modules/cms/validate";
import { CurriculumCascade } from "./shared";
import { useCmsError } from "./use-cms-error";

interface Context {
  curriculumId: string;
  subjectId: string;
  chapterId: string | null;
  topicId: string | null;
  language: string;
}
interface Props {
  revision?: ContentRevision | null;
  duplicateOf?: ContentRevision | null;
  answerKey?: Record<string, unknown> | null;
  initialCurriculumId?: string;
  initialChapterId?: string | null;
  initialTopicId?: string | null;
  onSaved?: (id: string, published?: boolean) => void;
}
const field =
  "mt-1 block w-full min-w-0 rounded-md border border-border bg-surface px-3 py-2 text-ink";
const limit = 20;
function fresh(id: number, r?: ContentRevision | null, k?: Props["answerKey"]) {
  return {
    id,
    ...initialDraft(r),
    savedAt: "",
    dirty: !r,
    titleHi: String(r?.titleHi ?? ""),
    descriptionEn: String(r?.descriptionEn ?? ""),
    descriptionHi: String(r?.descriptionHi ?? ""),
    explanationHi: String(r?.explanationHi ?? ""),
    steps: Array.isArray(r?.solutionStepsEn) ? r.solutionStepsEn.join("\n") : "",
    tags: Array.isArray(r?.tags) ? r.tags.join(", ") : "",
    difficulty: String(r?.difficulty ?? ""),
    suggestedMinutes: String(r?.suggestedMinutes ?? ""),
    summary: r?.status === "draft" ? String(r.changeSummary ?? "") : "",
    selected: true,
    published: false,
    submitted: false,
    override: null as Context | null,
    error: "",
    invalid: "",
    titleEn: String(r?.titleEn ?? ""),
    statementEn: String(r?.statementEn ?? ""),
    statementHi: String(r?.statementHi ?? ""),
    questionType: String(r?.questionType ?? "single_mcq"),
    options:
      Array.isArray(r?.options) && r.options.length
        ? (r.options as QuestionOption[])
        : ["a", "b"].map((id): QuestionOption => ({ id, labelEn: "" })),
    correct: Array.isArray(k?.correctOptionIds) ? k.correctOptionIds.map(String) : [],
    boolean: String(k?.correctBoolean ?? ""),
    numeric: String(k?.acceptedNumeric ?? ""),
    tolerance: String(k?.tolerance ?? ""),
    accepted: Array.isArray(k?.acceptedAnswers) ? k.acceptedAnswers.join("\n") : "",
    model: String(k?.modelAnswer ?? ""),
    marks: String(r?.suggestedMarks ?? 1),
    explanationEn: String(r?.explanationEn ?? ""),
  };
}
type Row = ReturnType<typeof fresh>;
function answer(q: Row) {
  switch (q.questionType) {
    case "single_mcq":
    case "multiple_mcq":
      return { options: q.options, correctOptionIds: q.correct };
    case "true_false":
      return { correctBoolean: q.boolean ? q.boolean === "true" : undefined };
    case "numerical":
      return {
        acceptedNumeric: q.numeric ? Number(q.numeric) : undefined,
        tolerance: q.tolerance ? Number(q.tolerance) : undefined,
      };
    case "fill_blank":
      return {
        acceptedAnswers: q.accepted
          .split(/\r?\n/)
          .map((a) => a.trim())
          .filter(Boolean),
      };
    default:
      return { modelAnswer: q.model };
  }
}
function ContextFields({
  value,
  patch,
  locked,
}: {
  value: Context;
  patch: (change: Partial<Context>) => void;
  locked: boolean;
}) {
  const t = useTranslations("auth.cms.form");
  return (
    <>
      <CurriculumCascade
        {...value}
        required
        locked={locked}
        onCurriculum={(curriculumId) => patch({ curriculumId })}
        onSubject={(subjectId) => patch({ subjectId })}
        onChapter={(chapterId) => patch({ chapterId })}
        onTopic={(topicId) => patch({ topicId })}
      />
      <label className="block font-semibold text-ink-soft">
        {t("language")} *
        <select
          className={field}
          value={value.language}
          onChange={(e) => patch({ language: e.target.value })}
        >
          {["en", "hi", "mr", "gu"].map((l) => (
            <option key={l} value={l}>
              {{ en: "English", hi: "हिन्दी", mr: "मराठी", gu: "ગુજરાતી" }[l]}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}

export function QuestionBuilder({
  revision,
  duplicateOf,
  answerKey,
  initialCurriculumId,
  initialChapterId,
  initialTopicId,
  onSaved,
}: Props) {
  const t = useTranslations("auth.cms.builder"),
    f = useTranslations("auth.cms.form"),
    c = useTranslations("auth.cms.common"),
    errorText = useCmsError();
  const source = revision ?? duplicateOf;
  const d = useTranslations("auth.cms.direct"),
    access = usePublishingAccess();
  const mayPublish = revision ? revision.canPublish : access.canPublish;
  const [context, setContext] = useState<Context>({
    curriculumId: source?.curriculumId ?? initialCurriculumId ?? "",
    subjectId: String(source?.subjectId ?? ""),
    chapterId: source?.chapterId ?? initialChapterId ?? null,
    topicId: source?.topicId ?? initialTopicId ?? null,
    language: source?.language ?? "en",
  });
  const [ownership, setOwnership] = useState(String(source?.ownershipDeclaration ?? ""));
  const [rows, setRows] = useState<Row[]>(() => [
    { ...fresh(1, source, answerKey), ...initialDraft(revision), dirty: !!duplicateOf },
  ]);
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const serial = useRef(1),
    requests = useRef(new Map<number, string>()),
    saving = useRef(false),
    root = useRef<HTMLFieldSetElement>(null);
  const dirty = rows.some((q) => q.dirty && !q.submitted);
  useDraftWarning(dirty);
  function patch(id: number, data: Partial<Row>, dirty = true) {
    setRows((prev) =>
      prev.map((q) =>
        q.id === id
          ? { ...q, ...(dirty ? { dirty: true, error: "", invalid: "" } : {}), ...data }
          : q,
      ),
    );
  }
  function move(i: number, d: number) {
    const next = [...rows];
    next.splice(i + d, 0, ...next.splice(i, 1));
    setRows(next);
  }
  function add(copy?: Row) {
    const clean = fresh(++serial.current);
    setRows([
      ...rows,
      copy
        ? {
            ...copy,
            id: clean.id,
            ...initialDraft(null),
            savedAt: "",
            selected: true,
            dirty: true,
            published: false,
            submitted: false,
            error: "",
            invalid: "",
          }
        : clean,
    ]);
  }
  function validate(q: Row) {
    if (!(q.override ?? context).curriculumId) return ["context", c("selectCurriculum")];
    if (!q.titleEn.trim()) return ["titleEn", f("titleEn")];
    if (q.statementEn.trim().length < 3) return ["statementEn", t("statement")];
    if (q.questionType.endsWith("mcq")) {
      const seen = new Set<string>();
      for (const o of q.options) {
        const label = o.labelEn.trim().toLowerCase();
        if (!label || seen.has(label)) return ["option-" + o.id, t("options")];
        seen.add(label);
      }
      if (!q.correct.length) return ["correct", t("correct")];
    } else if (q.questionType === "true_false" && !q.boolean) return ["boolean", t("correct")];
    else if (q.questionType === "numerical") {
      if (!q.numeric || !Number.isFinite(+q.numeric)) return ["numeric", f("acceptedNumeric")];
      if (+q.tolerance < 0) return ["tolerance", f("tolerance") + " ≥ 0"];
    } else if (q.questionType === "fill_blank") {
      const list = answer(q).acceptedAnswers ?? [];
      if (!list.length || list.length > 20 || list.some((a) => a.length > 500))
        return ["accepted", t("answers")];
    } else if (q.questionType.endsWith("_answer") && q.model.trim().length < 10)
      return ["model", t("model")];
    if (!q.marks || +q.marks < 0 || +q.marks > 1000) return ["marks", f("marks") + " (0–1000)"];
    return null;
  }
  async function save(action: "draft" | "review" | "publish") {
    const submit = action !== "draft";
    if (saving.current) return;
    setMessage("");
    const missingShared =
      !context.curriculumId &&
      rows.some((q) => !q.override && !q.submitted && (!submit || q.selected));
    if (missingShared) {
      setMessage(c("selectCurriculum"));
      root.current?.querySelector("select")?.focus();
      return;
    }
    if (submit && ownership.trim().length < 10) {
      setMessage(f("ownershipHint"));
      root.current?.querySelector<HTMLTextAreaElement>("[name=ownership]")?.focus();
      return;
    }
    const chosen = rows.filter((q) => !q.submitted && (!submit || q.selected));
    if (
      !chosen.length ||
      (submit &&
        !window.confirm(
          action === "publish" ? d("confirm") : t("confirm", { count: chosen.length }),
        ))
    )
      return;
    saving.current = true;
    setBusy(true);
    let first: HTMLElement | null = null,
      last = "";
    try {
      for (const q of chosen) {
        let id = q.revisionId;
        const issue = submit ? validate(q) : !q.titleEn.trim() ? ["titleEn", f("titleEn")] : null;
        if (issue) patch(q.id, { invalid: issue[0], error: issue[1] }, false);
        else
          try {
            const a = q.override ?? context;
            const payload = {
              ...a,
              subjectId: a.subjectId || undefined,
              type: "question",
              titleEn: q.titleEn,
              ownershipDeclaration: ownership,
              statementEn: q.statementEn,
              titleHi: q.titleHi,
              descriptionEn: q.descriptionEn,
              descriptionHi: q.descriptionHi,
              explanationHi: q.explanationHi,
              difficulty: q.difficulty || undefined,
              suggestedMinutes: q.suggestedMinutes ? Number(q.suggestedMinutes) : undefined,
              solutionStepsEn: q.steps.split("\n").filter((x) => x.trim()),
              tags: q.tags
                .split(",")
                .map((x) => x.trim())
                .filter(Boolean),
              changeSummary: q.summary,
              statementHi: q.statementHi,
              questionType: q.questionType,
              explanationEn: q.explanationEn,
              suggestedMarks: +q.marks,
              options: [],
              ...answer(q),
            };
            let version = q.version;
            if (!id || q.dirty || (!q.savedAt && revision && revision.status !== "draft")) {
              const requestId = requests.current.get(q.id) ?? crypto.randomUUID();
              requests.current.set(q.id, requestId);
              const result = await saveContent(q, payload, requestId);
              requests.current.delete(q.id);
              id = result.revisionId;
              version = result.version;
            }
            patch(
              q.id,
              {
                revisionId: id,
                version,
                dirty: false,
                savedAt: new Date().toISOString(),
                error: "",
                invalid: "",
              },
              false,
            );
            if (submit) {
              if (action === "publish") await publishRevision(id, version);
              else await submitContentForReview(id);
              patch(
                q.id,
                { submitted: true, selected: false, published: action === "publish" },
                false,
              );
            }
            last = id;
            continue;
          } catch (error) {
            patch(q.id, { error: errorText(error), invalid: "" }, false);
          }
        const section = root.current?.querySelector<HTMLDetailsElement>(
          '[data-row="' + q.id + '"]',
        );
        if (section) {
          section.open = true;
          first ??=
            issue?.[0] === "context"
              ? ((q.override ? section : root.current)?.querySelector<HTMLElement>("select") ??
                null)
              : (section.querySelector<HTMLElement>(
                  '[name="' + (issue?.[0] === "correct" ? "correct-" + q.id : issue?.[0]) + '"]',
                ) ?? section.querySelector("summary"));
        }
      }
    } finally {
      saving.current = false;
      setBusy(false);
    }
    if (first)
      requestAnimationFrame(() => {
        first?.focus();
        first?.scrollIntoView({ block: "center" });
      });
    if (last && (!source || !first)) onSaved?.(last, action === "publish");
  }
  return (
    <fieldset
      ref={root}
      disabled={busy}
      aria-busy={busy}
      className="min-w-0 space-y-4 rounded-lg border border-border bg-surface p-4 text-sm [&_input]:accent-brand"
    >
      <h2 className="font-display text-xl text-brand">{t("title")}</h2>
      <EditionStatus
        revision={revision}
        dirty={dirty}
        savedAt={rows[0]?.submitted ? null : rows[0]?.savedAt || null}
      />
      {access.error && <p role="alert">{access.error}</p>}
      <ContextFields
        value={context}
        locked={rows.some((q) => q.revisionId && !q.override)}
        patch={(data) => {
          setContext((prev) => ({ ...prev, ...data }));
          setRows((prev) =>
            prev.map((q) => (q.override || q.submitted ? q : { ...q, dirty: true })),
          );
        }}
      />
      <label className="block font-medium text-ink-soft">
        {f("ownershipDeclaration")} *
        <textarea
          className={field}
          name="ownership"
          required
          maxLength={1000}
          value={ownership}
          placeholder={f("ownershipHint")}
          onChange={(e) => {
            setOwnership(e.target.value);
            setMessage("");
            setRows((prev) => prev.map((q) => (q.submitted ? q : { ...q, dirty: true })));
          }}
        />
      </label>
      {message && <p role="alert">{message}</p>}
      <p className="border-y border-border bg-surface-muted px-3 py-2 font-semibold text-brand">
        {t("total", {
          count: rows.length,
          marks: Number(rows.reduce((n, q) => n + (Number(q.marks) || 0), 0).toFixed(4)),
        })}
      </p>
      {rows.map((q, i) => {
        const change = (data: Partial<Row>) => patch(q.id, data);
        const hint = (key: string) =>
          q.invalid === key ? <strong className="block text-danger">{q.error}</strong> : null;
        function input(
          key:
            | "titleEn"
            | "statementEn"
            | "statementHi"
            | "marks"
            | "numeric"
            | "tolerance"
            | "model"
            | "accepted"
            | "titleHi"
            | "descriptionEn"
            | "descriptionHi"
            | "explanationHi"
            | "steps"
            | "tags"
            | "suggestedMinutes"
            | "summary"
            | "explanationEn",
          label: string,
          max: number,
          area = false,
          optional = false,
        ) {
          const props = {
            name: key,
            className: field,
            value: q[key],
            required: !optional,
            "aria-invalid": q.invalid === key,
            maxLength: max,
          };
          return (
            <label className="block font-medium text-ink-soft">
              {label}
              {optional ? "" : " *"}
              {area ? (
                <textarea {...props} onChange={(e) => change({ [key]: e.target.value })} />
              ) : (
                <input
                  {...props}
                  type={["marks", "numeric", "tolerance"].includes(key) ? "number" : "text"}
                  step="any"
                  onChange={(e) => change({ [key]: e.target.value })}
                />
              )}
              {hint(key)}
            </label>
          );
        }
        return (
          <details key={q.id} data-row={q.id} open className="rounded-md border border-border p-3">
            <summary className="cursor-pointer break-words font-semibold text-brand">
              {i + 1}. {q.titleEn || t(q.questionType)} ·{" "}
              <span aria-live="polite">
                {q.error ||
                  (q.published
                    ? "✓ " + d("publish")
                    : q.submitted
                      ? f("submitted")
                      : q.dirty
                        ? f("unsavedChanges")
                        : c("saved"))}
              </span>
            </summary>
            <div className="my-3 flex flex-wrap items-center gap-2">
              <label>
                <input
                  type="checkbox"
                  checked={q.selected}
                  disabled={q.submitted}
                  onChange={(e) => patch(q.id, { selected: e.target.checked }, false)}
                />{" "}
                {t("selected")}
              </label>
              {!source && (
                <>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={rows.length >= limit}
                    onClick={() => add(q)}
                  >
                    {f("duplicateQuestion")}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={!i}
                    aria-label={t("up")}
                    onClick={() => move(i, -1)}
                  >
                    ↑
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={i === rows.length - 1}
                    aria-label={t("down")}
                    onClick={() => move(i, 1)}
                  >
                    ↓
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={rows.length === 1}
                    onClick={() => {
                      if (!q.dirty || window.confirm(t("remove")))
                        setRows(rows.filter((r) => r !== q));
                    }}
                  >
                    {f("removeBlock")}
                  </Button>
                </>
              )}
            </div>
            <fieldset disabled={q.submitted} className="min-w-0 space-y-4 [&>label]:block">
              {!source && (
                <label>
                  <input
                    type="checkbox"
                    disabled={!!q.revisionId}
                    checked={!!q.override}
                    onChange={(e) => change({ override: e.target.checked ? context : null })}
                  />{" "}
                  {t("override")}
                </label>
              )}
              {q.override && (
                <ContextFields
                  locked={!!q.revisionId}
                  value={q.override}
                  patch={(data) =>
                    setRows((prev) =>
                      prev.map((r) =>
                        r.id === q.id
                          ? { ...r, dirty: true, override: { ...(r.override ?? context), ...data } }
                          : r,
                      ),
                    )
                  }
                />
              )}
              {hint("context")}
              {input("titleEn", f("titleEn"), 300)}
              <label className="block font-medium text-ink-soft">
                {f("questionType")} *
                <select
                  className={field}
                  value={q.questionType}
                  onChange={(e) => change({ questionType: e.target.value, correct: [] })}
                >
                  {QUESTION_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {t(type)}
                    </option>
                  ))}
                </select>
              </label>
              {input("statementEn", f("statementEn"), 5000, true)}
              {input("statementHi", f("statementHi"), 5000, true, true)}
              {q.questionType.endsWith("mcq") ? (
                <fieldset className="space-y-2">
                  <legend>
                    {f("options")} · {f("markCorrect")} *
                  </legend>
                  {q.options.map((o) => (
                    <div key={o.id} className="flex flex-wrap items-center gap-2">
                      <input
                        name={"correct-" + q.id}
                        type={q.questionType === "single_mcq" ? "radio" : "checkbox"}
                        aria-label={f("markCorrect") + " " + o.id}
                        checked={q.correct.includes(o.id)}
                        onChange={(e) =>
                          change({
                            correct:
                              q.questionType === "single_mcq"
                                ? [o.id]
                                : e.target.checked
                                  ? [...q.correct, o.id]
                                  : q.correct.filter((id) => id !== o.id),
                          })
                        }
                      />
                      <label className="min-w-24 flex-1">
                        {f("option")} {o.id} *
                        <input
                          className={field}
                          name={"option-" + o.id}
                          required
                          maxLength={500}
                          value={o.labelEn}
                          onChange={(e) =>
                            change({
                              options: q.options.map((x) =>
                                x.id === o.id ? { ...x, labelEn: e.target.value } : x,
                              ),
                            })
                          }
                        />
                        {hint("option-" + o.id)}
                      </label>
                      <label className="min-w-24 flex-1">
                        {f("option")} {o.id} (हिन्दी)
                        <input
                          className={field}
                          maxLength={500}
                          value={o.labelHi ?? ""}
                          onChange={(e) =>
                            change({
                              options: q.options.map((x) =>
                                x.id === o.id ? { ...x, labelHi: e.target.value } : x,
                              ),
                            })
                          }
                        />
                      </label>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={q.options.length <= 2}
                        onClick={() =>
                          change({
                            options: q.options.filter((x) => x.id !== o.id),
                            correct: q.correct.filter((id) => id !== o.id),
                          })
                        }
                      >
                        {f("removeBlock")}
                      </Button>
                    </div>
                  ))}
                  {hint("correct")}
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={q.options.length >= 12}
                    onClick={() =>
                      change({
                        options: [
                          ...q.options,
                          {
                            id: Array.from("abcdefghijkl").find(
                              (id) => !q.options.some((o) => o.id === id),
                            )!,
                            labelEn: "",
                          },
                        ],
                      })
                    }
                  >
                    {f("addOption")}
                  </Button>
                </fieldset>
              ) : q.questionType === "true_false" ? (
                <label>
                  {f("correctAnswer")} *
                  <select
                    className={field}
                    required
                    name="boolean"
                    value={q.boolean}
                    onChange={(e) => change({ boolean: e.target.value })}
                  >
                    <option value="">—</option>
                    <option value="true">{t("yes")}</option>
                    <option value="false">{t("no")}</option>
                  </select>
                  {hint("boolean")}
                </label>
              ) : q.questionType === "numerical" ? (
                <>
                  {input("numeric", f("acceptedNumeric"), 50)}
                  {input("tolerance", f("tolerance"), 50, false, true)}
                </>
              ) : q.questionType === "fill_blank" ? (
                input("accepted", d("answers"), 10019, true)
              ) : (
                input("model", f("modelAnswer"), 10000, true)
              )}
              {input("explanationEn", f("explanation"), 5000, true, true)}
              {input("marks", f("marks"), 10)}
              <details className="space-y-2">
                <summary className="cursor-pointer font-semibold">{f("advancedSettings")}</summary>
                {input("titleHi", f("titleHi"), 300, false, true)}
                {input("descriptionEn", f("descriptionEn"), 2000, true, true)}
                {input("descriptionHi", d("descHi"), 2000, true, true)}
                {input("explanationHi", d("explanationHi"), 5000, true, true)}
                {input("steps", d("steps"), 60029, true, true)}
                {input("tags", d("tags"), 1219, false, true)}
                {input("suggestedMinutes", d("suggested"), 5, false, true)}
                <label>
                  {f("difficulty")}
                  <select
                    value={q.difficulty}
                    className={field}
                    onChange={(e) => change({ difficulty: e.target.value })}
                  >
                    <option value="">{f("difficultyNone")}</option>
                    <option value="foundation">{f("diffFoundation")}</option>
                    <option value="intermediate">{f("diffIntermediate")}</option>
                    <option value="advanced">{f("diffAdvanced")}</option>
                  </select>
                </label>
                {input("summary", d("summary"), 500, false, true)}
              </details>
            </fieldset>
            <details className="mt-3 bg-surface-muted p-3">
              <summary className="cursor-pointer">{f("questionPreview")}</summary>
              <p className="whitespace-pre-wrap break-words">{q.statementEn}</p>
              <p lang="hi">{q.statementHi}</p>
              {q.questionType.endsWith("mcq") && (
                <ol className="list-inside list-decimal">
                  {q.options.map((o) => (
                    <li key={o.id}>{o.labelEn}</li>
                  ))}
                </ol>
              )}
            </details>
          </details>
        );
      })}
      <div className="flex flex-wrap gap-2">
        {!source && (
          <Button variant="secondary" disabled={rows.length >= limit} onClick={() => add()}>
            {t("add")}
          </Button>
        )}
        <Button
          disabled={busy || rows.every((q) => q.submitted)}
          onClick={() => void save("draft")}
        >
          {busy ? c("loading") : c("saveDraft")}
        </Button>
        {mayPublish && (
          <Button
            disabled={busy || !rows.some((q) => q.selected)}
            onClick={() => void save("publish")}
          >
            {rows.length > 1 ? d("batch") : d(publishLabel(revision))}
          </Button>
        )}
        <Button
          variant="secondary"
          disabled={busy || !rows.some((q) => q.selected)}
          onClick={() => void save("review")}
        >
          {t("submit")}
        </Button>
      </div>
    </fieldset>
  );
}
