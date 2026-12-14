"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AuthErrorAlert, AuthSuccessAlert } from "@/components/auth/auth-ui";
import {
  accountErrorCode,
  importContentRows,
  type ImportRowResult,
} from "@/services/cms/cms-service";

/**
 * Website bulk import (Phase 5H). CSV/JSON parsed in the browser with a
 * bounded custom parser (no formula evaluation); server dry-run validates
 * before any write; confirmation is idempotent per import key. Templates
 * and failure reports are generated here; CSV cells starting with
 * = + - @ are escaped against formula injection.
 */

const TYPES = ["chapters", "topics", "videos", "notes", "questions"] as const;
type ImportType = (typeof TYPES)[number];

const TEMPLATES: Record<ImportType, { headers: string[]; sample: string[] }> = {
  chapters: {
    headers: ["code", "curriculumId", "titleEn", "titleHi", "chapterNumber"],
    sample: [
      "rational-numbers",
      "cbse-2026-class-8-mathematics",
      "Rational Numbers",
      "परिमेय संख्याएँ",
      "1",
    ],
  },
  topics: {
    headers: ["code", "chapterId", "titleEn", "titleHi", "order"],
    sample: [
      "introduction",
      "cbse-2026-class-8-mathematics--rational-numbers",
      "Introduction",
      "परिचय",
      "1",
    ],
  },
  videos: {
    headers: [
      "curriculumId",
      "chapterId",
      "topicId",
      "titleEn",
      "titleHi",
      "language",
      "videoSourceType",
      "externalUrl",
      "ownershipDeclaration",
    ],
    sample: [
      "cbse-2026-class-8-mathematics",
      "",
      "",
      "Sample video",
      "नमूना वीडियो",
      "en",
      "external",
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "I own this content or have permission to share it.",
    ],
  },
  notes: {
    headers: [
      "curriculumId",
      "chapterId",
      "topicId",
      "titleEn",
      "titleHi",
      "language",
      "resourceKind",
      "assetId",
      "ownershipDeclaration",
    ],
    sample: [
      "cbse-2026-class-8-mathematics",
      "",
      "",
      "Sample notes",
      "नमूना नोट्स",
      "en",
      "revision_notes",
      "",
      "I own this content or have permission to share it.",
    ],
  },
  questions: {
    headers: [
      "curriculumId",
      "chapterId",
      "topicId",
      "titleEn",
      "language",
      "questionType",
      "statementEn",
      "optionsJson",
      "correctOptionIds",
      "suggestedMarks",
      "ownershipDeclaration",
    ],
    sample: [
      "cbse-2026-class-8-mathematics",
      "",
      "",
      "Sample question",
      "en",
      "single_mcq",
      "What is 1/2 + 1/3?",
      '[{"id":"a","labelEn":"5/6"},{"id":"b","labelEn":"2/5"}]',
      "a",
      "1",
      "I own this content or have permission to share it.",
    ],
  },
};

function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  const [head, ...body] = rows.filter((r) => r.some((c) => c.trim() !== ""));
  if (!head) return [];
  return body.map((cells) =>
    Object.fromEntries(head.map((h, i) => [h.trim(), (cells[i] ?? "").trim()])),
  );
}

function csvEscape(cell: string): string {
  const safe = /^[=+\-@]/.test(cell) ? `'${cell}` : cell;
  return /[",\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

function download(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function normalizeRow(type: ImportType, row: Record<string, string>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...row };
  if (type === "chapters" || type === "topics") {
    if (type === "chapters" && row.chapterNumber) out.chapterNumber = Number(row.chapterNumber);
    if (type === "topics" && row.order) out.order = Number(row.order);
    return out;
  }
  if (!out.titleEn) out.titleEn = row.titleEn ?? "";
  if (type === "questions") {
    try {
      out.options = row.optionsJson ? JSON.parse(row.optionsJson) : [];
    } catch {
      out.options = [];
    }
    out.correctOptionIds = (row.correctOptionIds ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    out.suggestedMarks = row.suggestedMarks ? Number(row.suggestedMarks) : 1;
    delete out.optionsJson;
  }
  if (type === "notes" && !row.assetId) {
    // Metadata-only rows need a resourceKind; file rows carry assetId from finalize flow.
    out.assetId = undefined;
  }
  return out;
}

export function ImportView() {
  const t = useTranslations("auth.cms.import");
  const tc = useTranslations("auth.cms.common");
  const [type, setType] = useState<ImportType>("questions");
  const [rows, setRows] = useState<readonly Record<string, unknown>[] | null>(null);
  const [results, setResults] = useState<readonly ImportRowResult[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [importKey] = useState(
    () => `import-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
  );

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setResults(null);
    try {
      const text = await file.text();
      let parsed: Record<string, unknown>[] = [];
      if (file.name.toLowerCase().endsWith(".json")) {
        const json = JSON.parse(text) as unknown;
        if (!Array.isArray(json)) throw new Error("json array expected");
        parsed = json as Record<string, unknown>[];
      } else {
        parsed = parseCsv(text).map((row) => normalizeRow(type, row));
      }
      if (parsed.length === 0) throw new Error("no rows");
      if (parsed.length > 200) throw new Error("too many rows");
      setRows(parsed);
    } catch {
      setError(t("parseError"));
      setRows(null);
    }
  }

  async function run(dryRun: boolean) {
    if (!rows) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await importContentRows({ type, importKey, dryRun, rows });
      setResults(result.results);
      setNotice(dryRun ? t("previewDone") : t("importDone"));
    } catch (caught) {
      setError(accountErrorCode(caught) === "permission-denied" ? t("denied") : tc("loadError"));
    } finally {
      setBusy(false);
    }
  }

  function downloadTemplate() {
    const tpl = TEMPLATES[type];
    download(
      `${type}-template.csv`,
      `${tpl.headers.join(",")}\n${tpl.sample.map(csvEscape).join(",")}\n`,
      "text/csv",
    );
  }

  function downloadFailures() {
    if (!results) return;
    const lines = [
      "row,status,error",
      ...results
        .filter((r) => r.status !== "created")
        .map((r) => [r.row, r.status, r.error ?? ""].map((c) => csvEscape(String(c))).join(",")),
    ];
    download("import-failures.csv", lines.join("\n"), "text/csv");
  }

  const selectClass =
    "min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm font-semibold text-ink";

  return (
    <div className="space-y-4">
      <AuthErrorAlert message={error} />
      <AuthSuccessAlert message={notice} />
      <label className="block max-w-sm text-sm font-semibold text-ink-soft">
        {t("importType")}
        <select
          className={`${selectClass} mt-1`}
          value={type}
          onChange={(e) => {
            setType(e.target.value as ImportType);
            setRows(null);
            setResults(null);
          }}
        >
          {TYPES.map((tp) => (
            <option key={tp} value={tp}>
              {tp}
            </option>
          ))}
        </select>
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" size="md" onClick={downloadTemplate}>
          {t("downloadTemplate")}
        </Button>
        <label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-border bg-surface px-4 text-sm font-bold text-ink">
          {t("chooseFile")}
          <input
            type="file"
            accept=".csv,.json"
            className="sr-only"
            onChange={(e) => void onFile(e.target.files?.[0])}
          />
        </label>
      </div>
      <p className="text-xs leading-5 text-muted">{t("limitsNote")}</p>

      {rows ? (
        <div className="space-y-3">
          <p className="text-sm font-semibold text-ink">{t("rowsReady", { count: rows.length })}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={busy}
              onClick={() => void run(true)}
            >
              {t("dryRun")}
            </Button>
            <Button type="button" size="md" disabled={busy} onClick={() => void run(false)}>
              {t("confirmImport")}
            </Button>
          </div>
        </div>
      ) : null}

      {results ? (
        <section aria-labelledby="import-results-title" className="space-y-2">
          <h3 id="import-results-title" className="font-display text-base font-extrabold text-ink">
            {t("results")}
          </h3>
          <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
            {results.map((r) => (
              <li key={r.row} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                <span className="font-bold text-ink">#{r.row}</span>
                <Badge
                  variant={
                    r.status === "created"
                      ? "success"
                      : r.status === "skipped_duplicate"
                        ? "warning"
                        : "danger"
                  }
                >
                  {r.status}
                </Badge>
                <span className="min-w-0 flex-1 text-muted">{r.error ?? r.id ?? ""}</span>
              </li>
            ))}
          </ul>
          {results.some((r) => r.status !== "created") ? (
            <Button type="button" variant="secondary" size="md" onClick={downloadFailures}>
              {t("downloadFailures")}
            </Button>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
