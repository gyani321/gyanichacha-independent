"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { callBackend } from "@/lib/firebase/callable-transport";
import {
  createContentRevision,
  updateContentRevision,
  type ContentRevision,
} from "@/services/cms/cms-service";
import { StatusBadge } from "./shared";
import { useCmsError } from "./use-cms-error";

export function usePublishingAccess() {
  const [access, setAccess] = useState<{
    canPublish: boolean;
    canAuthor: boolean;
    superAdmin: boolean;
  } | null>(null);
  const [error, setError] = useState("");
  const errorText = useCmsError();
  useEffect(() => {
    let active = true;
    callBackend<Record<string, never>, NonNullable<typeof access>>("getPublishingAccess", {})
      .then((r) => {
        if (active) setAccess(r);
      })
      .catch((e) => {
        if (active) setError(errorText(e));
      });
    return () => {
      active = false;
    };
  }, [errorText]);
  return { ...access, error };
}
export function useDraftWarning(dirty: boolean) {
  const t = useTranslations("auth.cms.direct");
  useEffect(() => {
    if (!dirty) return;
    const unload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    function guard(e: MouseEvent) {
      if (!(e.target instanceof Element) || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (
        e.target.closest('a[href]:not([target="_blank"]), [data-leave-editor]') &&
        !window.confirm(t("leave"))
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    }
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", guard, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      document.removeEventListener("click", guard, true);
    };
  }, [dirty, t]);
}

export type DraftPointer = { revisionId: string; version: string };
export function initialDraft(r?: ContentRevision | null): DraftPointer {
  return { revisionId: r?.id ?? "", version: r?.version ?? "" };
}
export async function saveContent(
  pointer: DraftPointer,
  payload: Record<string, unknown>,
  requestId: string,
) {
  if (!pointer.revisionId) {
    const saved = await createContentRevision({ ...payload, draftOnly: true, requestId });
    return { revisionId: saved.revisionId, version: requestId };
  }
  const saved = await updateContentRevision({
    ...payload,
    draftOnly: true,
    revisionId: pointer.revisionId,
    expectedVersion: pointer.version,
    mutationId: requestId,
  });
  return { revisionId: saved.revisionId, version: saved.version };
}
export function EditionStatus({
  revision,
  dirty,
  savedAt,
}: {
  revision?: ContentRevision | null;
  dirty: boolean;
  savedAt?: string | null;
}) {
  const t = useTranslations("auth.cms.direct"),
    f = useTranslations("auth.cms.form");
  const when = savedAt ?? revision?.updatedAt;
  const changes = revision?.liveRevisionId && (revision.liveRevisionId !== revision.id || savedAt);
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface-muted p-3 text-sm"
    >
      <StatusBadge status={savedAt ? "draft" : (revision?.status ?? "draft")} />
      {revision && <strong>r{revision.revisionNumber}</strong>}
      {changes && <strong className="text-brand">{t("changes")}</strong>}
      {revision?.held && <strong className="text-danger">{t("hold")}</strong>}
      {when && (
        <span className="text-ink-soft">
          {f("lastSaved", { time: new Date(when).toLocaleString() })}
        </span>
      )}
      {dirty && <strong className="text-warning">{f("unsavedChanges")}</strong>}
    </div>
  );
}
export function publishLabel(r?: ContentRevision | null) {
  return r?.liveRevisionId ? "update" : r?.status === "unpublished" ? "republish" : "publish";
}
export const editorField =
  "mt-1 block min-h-10 w-full min-w-0 rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink";
export function getReason(message: string, error: string) {
  const reason = window.prompt(message)?.trim();
  if (reason === undefined) return;
  if (reason.length < 3 || reason.length > 1000) {
    window.alert(error);
    return;
  }
  return reason;
}
