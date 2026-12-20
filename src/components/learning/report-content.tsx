"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { callBackend } from "@/lib/firebase/callable-transport";
import { accountErrorCode } from "@/services/cms/cms-service";

export function ReportContent({
  kind,
  contentId,
  revisionId,
  attemptId,
  learnerId,
}: {
  kind: "question" | "assessment" | "resource";
  contentId: string;
  revisionId: string;
  attemptId?: string;
  learnerId?: string;
}) {
  const t = useTranslations("auth.cms.direct"),
    c = useTranslations("auth.cms.common");
  const [open, setOpen] = useState(false),
    [category, setCategory] = useState(kind === "question" ? "answer" : "incorrect");
  const [description, setDescription] = useState(""),
    [busy, setBusy] = useState(false),
    [sent, setSent] = useState(false),
    [error, setError] = useState("");
  async function send() {
    setBusy(true);
    setError("");
    try {
      await callBackend("reportContent", {
        kind,
        contentId,
        revisionId,
        category,
        description,
        ...(learnerId ? { learnerId } : {}),
        ...(attemptId ? { attemptId } : {}),
      });
      setSent(true);
      setDescription("");
    } catch (e) {
      const code = accountErrorCode(e);
      setError(
        code === "already-exists"
          ? t("duplicate")
          : code === "resource-exhausted"
            ? t("limit")
            : c("loadError"),
      );
    } finally {
      setBusy(false);
    }
  }
  if (sent)
    return (
      <p className="text-sm font-semibold text-brand" role="status">
        {t("sent")}
      </p>
    );
  return (
    <div className="my-2 space-y-2 text-sm">
      <Button size="sm" variant="ghost" aria-expanded={open} onClick={() => setOpen(!open)}>
        {t("report")}
        {kind === "assessment"
          ? " · " + t("assessment")
          : kind === "question"
            ? " · " + t("questionLabel")
            : ""}
      </Button>
      {open && (
        <fieldset
          disabled={busy}
          className="grid min-w-0 gap-3 rounded-xl border border-border bg-surface-muted p-4"
        >
          <label className="font-semibold text-ink">
            {t("category")}
            <select
              className="mt-1 block min-h-11 w-full rounded-lg border border-border bg-surface p-2"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {[
                "incorrect",
                "answer",
                "incomplete",
                "broken",
                "inappropriate",
                "copyright",
                "other",
              ].map((key) => (
                <option key={key} value={key}>
                  {t(key)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("description")}
            <textarea
              rows={3}
              maxLength={600}
              className="mt-1 block w-full rounded-lg border border-border bg-surface p-2"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
          {error && (
            <p role="alert" className="text-danger">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void send()}>{busy ? c("loading") : t("send")}</Button>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {c("cancel")}
            </Button>
          </div>
        </fieldset>
      )}
    </div>
  );
}
