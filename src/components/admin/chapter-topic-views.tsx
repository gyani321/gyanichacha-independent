"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button, buttonStyles } from "@/components/ui/button";
import { AuthErrorAlert, AuthSuccessAlert, AuthTextInput } from "@/components/auth/auth-ui";
import { CurriculumCascade, StatusBadge } from "@/components/cms/shared";
import {
  archiveChapter,
  archiveTopic,
  createChapter,
  createTopic,
  listChapters,
  listTopics,
  restoreChapter,
  restoreTopic,
  updateChapter,
  updateTopic,
  accountErrorCode,
  type ChapterRecord,
  type TopicRecord,
} from "@/services/cms/cms-service";

const selectClass =
  "min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm font-semibold text-ink";

export function ChaptersView() {
  const t = useTranslations("auth.cms.chapters");
  const tc = useTranslations("auth.cms.common");
  const [items, setItems] = useState<readonly ChapterRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [curriculumId, setCurriculumId] = useState("");
  const [form, setForm] = useState({ code: "", titleEn: "", titleHi: "", chapterNumber: "1" });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listChapters({
        ...(curriculumId ? { curriculumId } : {}),
        limit: 50,
      });
      setItems(result.items);
    } catch {
      setError(tc("loadError"));
    } finally {
      setLoading(false);
    }
  }, [curriculumId, tc]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await listChapters({
          ...(curriculumId ? { curriculumId } : {}),
          limit: 50,
        });
        if (!cancelled) {
          setItems(result.items);
          setError(null);
        }
      } catch {
        if (!cancelled) setError(tc("loadError"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [curriculumId, tc]);

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (editingId) {
        await updateChapter({
          id: editingId,
          titleEn: form.titleEn,
          titleHi: form.titleHi,
          chapterNumber: Number(form.chapterNumber),
        });
        setNotice(t("updated"));
      } else {
        await createChapter({
          code: form.code.trim().toLowerCase(),
          curriculumId,
          titleEn: form.titleEn,
          titleHi: form.titleHi,
          chapterNumber: Number(form.chapterNumber),
        });
        setNotice(t("created"));
      }
      setEditingId(null);
      setForm({ code: "", titleEn: "", titleHi: "", chapterNumber: "1" });
      await reload();
    } catch (caught) {
      setError(accountErrorCode(caught) === "already-exists" ? t("duplicate") : tc("loadError"));
    } finally {
      setBusy(false);
    }
  }

  async function act(id: string, fn: () => Promise<unknown>, done: string) {
    setError(null);
    try {
      await fn();
      setNotice(done);
      await reload();
    } catch (caught) {
      if (accountErrorCode(caught) === "failed-precondition") setError(t("archiveBlocked"));
      else setError(tc("loadError"));
    }
  }

  return (
    <div className="space-y-5">
      <AuthErrorAlert message={error} />
      <AuthSuccessAlert message={notice} />
      <form
        onSubmit={handleSave}
        className="space-y-3 rounded-2xl border border-border bg-surface px-4 py-4"
      >
        <h3 className="font-display text-base font-extrabold text-ink">
          {editingId ? t("editTitle") : t("createTitle")}
        </h3>
        <label className="block text-sm font-semibold text-ink-soft">
          {tc("curriculum")}
          <select
            className={`${selectClass} mt-1`}
            value={curriculumId}
            onChange={(e) => setCurriculumId(e.target.value)}
            required={!editingId}
          >
            <option value="">{tc("selectCurriculum")}</option>
            <CurriculumOptions curriculumId={curriculumId} />
          </select>
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <AuthTextInput
            id="ch-code"
            label={t("code")}
            value={form.code}
            disabled={Boolean(editingId)}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
            required={!editingId}
          />
          <AuthTextInput
            id="ch-num"
            label={t("chapterNumber")}
            type="number"
            value={form.chapterNumber}
            onChange={(e) => setForm({ ...form, chapterNumber: e.target.value })}
            required
          />
          <AuthTextInput
            id="ch-en"
            label={t("titleEn")}
            value={form.titleEn}
            onChange={(e) => setForm({ ...form, titleEn: e.target.value })}
            required
          />
          <AuthTextInput
            id="ch-hi"
            label={t("titleHi")}
            value={form.titleHi}
            onChange={(e) => setForm({ ...form, titleHi: e.target.value })}
            required
          />
        </div>
        <div className="flex gap-2">
          <Button type="submit" disabled={busy}>
            {editingId ? t("saveChanges") : tc("create")}
          </Button>
          {editingId ? (
            <Button type="button" variant="ghost" onClick={() => setEditingId(null)}>
              {tc("cancel")}
            </Button>
          ) : null}
        </div>
      </form>

      {loading ? (
        <div
          aria-busy="true"
          role="status"
          className="h-36 animate-pulse rounded-2xl bg-surface-muted"
        />
      ) : items.length === 0 ? (
        <p className="text-sm text-muted">{t("empty")}</p>
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-ink">
                  {item.chapterNumber ?? ""}. {item.titleEn ?? item.id}
                </span>
                <span className="block text-xs tabular-nums text-muted">{item.id}</span>
              </span>
              <StatusBadge status={item.status} />
              <span className="flex gap-1">
                <Link
                  href={`/admin/topics?chapterId=${encodeURIComponent(item.id)}`}
                  className={buttonStyles({ variant: "ghost", size: "sm" })}
                >
                  {t("viewTopics")}
                </Link>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setEditingId(item.id);
                    setCurriculumId(item.curriculumId ?? "");
                    setForm({
                      code: item.code,
                      titleEn: item.titleEn ?? "",
                      titleHi: item.titleHi ?? "",
                      chapterNumber: String(item.chapterNumber ?? 1),
                    });
                  }}
                >
                  {tc("edit")}
                </Button>
                {item.status === "archived" ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void act(item.id, () => restoreChapter(item.id), t("restored"))}
                  >
                    {tc("restore")}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void act(item.id, () => archiveChapter(item.id), t("archived"))}
                  >
                    {tc("archive")}
                  </Button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CurriculumOptions({ curriculumId }: { curriculumId: string }) {
  const [options, setOptions] = useState<readonly { id: string; label: string }[]>([]);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { listCurricula } = await import("@/services/accounts/curriculum-service");
      const result = await listCurricula({ limit: 50 }).catch(() => null);
      if (!cancelled && result) {
        setOptions(
          result.curricula.map((c) => ({
            id: c.id,
            label: `${c.titleEn ?? c.id} (Class ${c.grade ?? "—"})`,
          })),
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return (
    <>
      {options.map((o) => (
        <option key={o.id} value={o.id} selected={o.id === curriculumId}>
          {o.label}
        </option>
      ))}
    </>
  );
}

export function TopicsView({ initialChapterId }: { initialChapterId?: string }) {
  const t = useTranslations("auth.cms.topics");
  const tc = useTranslations("auth.cms.common");
  const [items, setItems] = useState<readonly TopicRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [curriculumId, setCurriculumId] = useState("");
  const [chapterId, setChapterId] = useState<string | null>(initialChapterId ?? null);
  const [topicId, setTopicId] = useState<string | null>(null);
  const [form, setForm] = useState({ code: "", titleEn: "", titleHi: "", order: "1" });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listTopics({
        ...(chapterId ? { chapterId } : curriculumId ? { curriculumId } : {}),
        limit: 50,
      });
      setItems(result.items);
    } catch {
      setError(tc("loadError"));
    } finally {
      setLoading(false);
    }
  }, [chapterId, curriculumId, tc]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await listTopics({
          ...(chapterId ? { chapterId } : curriculumId ? { curriculumId } : {}),
          limit: 50,
        });
        if (!cancelled) {
          setItems(result.items);
          setError(null);
        }
      } catch {
        if (!cancelled) setError(tc("loadError"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [chapterId, curriculumId, tc]);

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (editingId) {
        await updateTopic({
          id: editingId,
          titleEn: form.titleEn,
          titleHi: form.titleHi,
          order: Number(form.order),
        });
        setNotice(t("updated"));
      } else {
        if (!chapterId) throw new Error("chapter required");
        await createTopic({
          code: form.code.trim().toLowerCase(),
          chapterId,
          titleEn: form.titleEn,
          titleHi: form.titleHi,
          order: Number(form.order),
        });
        setNotice(t("created"));
      }
      setEditingId(null);
      setForm({ code: "", titleEn: "", titleHi: "", order: "1" });
      await reload();
    } catch (caught) {
      setError(accountErrorCode(caught) === "already-exists" ? t("duplicate") : tc("loadError"));
    } finally {
      setBusy(false);
    }
  }

  async function act(id: string, fn: () => Promise<unknown>, done: string) {
    setError(null);
    try {
      await fn();
      setNotice(done);
      await reload();
    } catch {
      setError(tc("loadError"));
    }
  }

  return (
    <div className="space-y-5">
      <AuthErrorAlert message={error} />
      <AuthSuccessAlert message={notice} />
      <CurriculumCascade
        curriculumId={curriculumId}
        chapterId={chapterId}
        topicId={topicId}
        onCurriculum={setCurriculumId}
        onChapter={setChapterId}
        onTopic={setTopicId}
      />
      <form
        onSubmit={handleSave}
        className="space-y-3 rounded-2xl border border-border bg-surface px-4 py-4"
      >
        <h3 className="font-display text-base font-extrabold text-ink">
          {editingId ? t("editTitle") : t("createTitle")}
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <AuthTextInput
            id="tp-code"
            label={t("code")}
            value={form.code}
            disabled={Boolean(editingId)}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
            required={!editingId}
          />
          <AuthTextInput
            id="tp-order"
            label={t("order")}
            type="number"
            value={form.order}
            onChange={(e) => setForm({ ...form, order: e.target.value })}
            required
          />
          <AuthTextInput
            id="tp-en"
            label={t("titleEn")}
            value={form.titleEn}
            onChange={(e) => setForm({ ...form, titleEn: e.target.value })}
            required
          />
          <AuthTextInput
            id="tp-hi"
            label={t("titleHi")}
            value={form.titleHi}
            onChange={(e) => setForm({ ...form, titleHi: e.target.value })}
            required
          />
        </div>
        <div className="flex gap-2">
          <Button type="submit" disabled={busy || (!editingId && !chapterId)}>
            {editingId ? t("saveChanges") : tc("create")}
          </Button>
          {editingId ? (
            <Button type="button" variant="ghost" onClick={() => setEditingId(null)}>
              {tc("cancel")}
            </Button>
          ) : null}
        </div>
        {!editingId && !chapterId ? (
          <p className="text-xs text-muted">{t("selectChapterFirst")}</p>
        ) : null}
      </form>

      {loading ? (
        <div
          aria-busy="true"
          role="status"
          className="h-36 animate-pulse rounded-2xl bg-surface-muted"
        />
      ) : items.length === 0 ? (
        <p className="text-sm text-muted">{t("empty")}</p>
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-ink">
                  {item.order ?? ""}. {item.titleEn ?? item.id}
                </span>
                <span className="block text-xs tabular-nums text-muted">{item.id}</span>
              </span>
              <StatusBadge status={item.status} />
              <span className="flex gap-1">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setEditingId(item.id);
                    setForm({
                      code: item.code,
                      titleEn: item.titleEn ?? "",
                      titleHi: item.titleHi ?? "",
                      order: String(item.order ?? 1),
                    });
                  }}
                >
                  {tc("edit")}
                </Button>
                {item.status === "archived" ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void act(item.id, () => restoreTopic(item.id), t("restored"))}
                  >
                    {tc("restore")}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void act(item.id, () => archiveTopic(item.id), t("archived"))}
                  >
                    {tc("archive")}
                  </Button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
