"use client";
import { GRADE_DEFINITIONS } from "@/config/grades";

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AuthErrorAlert, AuthSuccessAlert, AuthTextInput } from "@/components/auth/auth-ui";
import { getAdminContext } from "@/services/accounts/admin-service";
import { accountErrorCode } from "@/services/accounts/account-service";
import {
  archiveBoard,
  archiveCurriculum,
  archiveGradeConfig,
  archiveStream,
  archiveSubject,
  createBoard,
  createCurriculum,
  createGradeConfig,
  createStream,
  createSubject,
  listBoards,
  listCurricula,
  listGradeConfigs,
  listStreams,
  listSubjects,
  restoreBoard,
  restoreCurriculum,
  restoreGradeConfig,
  restoreStream,
  restoreSubject,
  updateBoard,
  updateCurriculum,
  updateGradeConfig,
  updateStream,
  updateSubject,
  type BoardRecord,
  type CurriculumRecord,
  type GradeConfigRecord,
  type StreamRecord,
  type SubjectRecord,
} from "@/services/accounts/curriculum-service";
import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";
import { buttonStyles } from "@/components/ui/button";

const selectClass =
  "min-h-11 rounded-lg border border-border bg-surface px-2.5 text-sm font-bold text-ink";

function useCanWrite(): boolean | null {
  const [canWrite, setCanWrite] = useState<boolean | null>(null);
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
  return canWrite;
}

function ManagerShell({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl font-extrabold text-ink">{title}</h2>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-muted">{intro}</p>
      </div>
      {children}
    </div>
  );
}

function FilterBar({
  status,
  onStatus,
  search,
  onSearch,
  statuses,
  labels,
}: {
  status: string;
  onStatus: (value: string) => void;
  search: string;
  onSearch: (value: string) => void;
  statuses: readonly string[];
  labels: { search: string; status: string; all: string };
}) {
  return (
    <div className="flex flex-wrap gap-3">
      <label className="min-w-0 flex-1 text-sm font-semibold text-ink-soft sm:max-w-xs">
        {labels.search}{" "}
        <input
          type="search"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          className={cn(selectClass, "mt-1 w-full font-normal")}
        />
      </label>
      <label className="text-sm font-semibold text-ink-soft">
        {labels.status}{" "}
        <select
          value={status}
          onChange={(e) => onStatus(e.target.value)}
          className={cn(selectClass, "ml-1 mt-1")}
        >
          <option value="">{labels.all}</option>
          {statuses.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

function RowActions({
  canWrite,
  archived,
  busy,
  onArchive,
  onRestore,
  labels,
}: {
  canWrite: boolean;
  archived: boolean;
  busy: boolean;
  onArchive: () => void;
  onRestore: () => void;
  labels: { archive: string; restore: string; confirmArchive: string; cancel: string };
}) {
  const [confirming, setConfirming] = useState(false);
  if (!canWrite) return null;
  if (archived) {
    return (
      <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={onRestore}>
        {labels.restore}
      </Button>
    );
  }
  if (confirming) {
    return (
      <span className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-warning">{labels.confirmArchive}</span>
        <Button type="button" variant="accent" size="sm" disabled={busy} onClick={onArchive}>
          {labels.archive}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={() => setConfirming(false)}
        >
          {labels.cancel}
        </Button>
      </span>
    );
  }
  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      disabled={busy}
      onClick={() => setConfirming(true)}
    >
      {labels.archive}
    </Button>
  );
}

export function BoardsManager() {
  const t = useTranslations("auth.curriculum.boards");
  const tc = useTranslations("auth.curriculum.common");
  const canWrite = useCanWrite();
  const [boards, setBoards] = useState<readonly BoardRecord[]>([]);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState({
    code: "",
    nameEn: "",
    nameHi: "",
    shortName: "",
    category: "central" as "central" | "state" | "other",
    region: "",
  });
  const [editingId, setEditingId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const result = await listBoards({
        ...(status ? { status } : {}),
        ...(search ? { search } : {}),
        limit: 50,
      });
      setBoards(result.boards);
      setError(null);
    } catch {
      setError(tc("loadError"));
    } finally {
      setLoading(false);
    }
  }, [status, search, tc]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await listBoards({
          ...(status ? { status } : {}),
          ...(search ? { search } : {}),
          limit: 50,
        });
        if (!cancelled) {
          setBoards(result.boards);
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
  }, [status, search, tc]);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setBusyId("create");
    setError(null);
    setNotice(null);
    try {
      if (editingId) {
        await updateBoard({
          id: editingId,
          nameEn: form.nameEn.trim(),
          nameHi: form.nameHi.trim(),
          shortName: form.shortName.trim(),
          category: form.category,
          region: form.region.trim() || null,
        });
        setNotice(t("updated"));
        setEditingId(null);
        setForm({
          code: "",
          nameEn: "",
          nameHi: "",
          shortName: "",
          category: "central",
          region: "",
        });
        await reload();
        return;
      }
      await createBoard({
        code: form.code.trim().toLowerCase(),
        nameEn: form.nameEn.trim(),
        nameHi: form.nameHi.trim(),
        shortName: form.shortName.trim(),
        category: form.category,
        region: form.region.trim() || null,
      });
      setNotice(t("created"));
      setForm({ code: "", nameEn: "", nameHi: "", shortName: "", category: "central", region: "" });
      await reload();
    } catch (caught) {
      setError(accountErrorCode(caught) === "already-exists" ? t("duplicate") : tc("saveError"));
    } finally {
      setBusyId(null);
    }
  }

  async function act(id: string, action: () => Promise<unknown>, done: string) {
    setBusyId(id);
    setError(null);
    try {
      await action();
      setNotice(done);
      await reload();
    } catch (caught) {
      setError(
        accountErrorCode(caught) === "failed-precondition" ? t("archiveBlocked") : tc("saveError"),
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <ManagerShell title={t("title")} intro={t("intro")}>
      <AuthErrorAlert message={error} />
      {error ? (
        <Button type="button" variant="secondary" size="md" onClick={() => void reload()}>
          {tc("retry")}
        </Button>
      ) : null}
      <AuthSuccessAlert message={notice} />
      <FilterBar
        status={status}
        onStatus={setStatus}
        search={search}
        onSearch={setSearch}
        statuses={["draft", "published", "archived"]}
        labels={{ search: tc("search"), status: tc("status"), all: tc("allStatuses") }}
      />
      {loading ? (
        <div aria-busy="true" className="h-36 animate-pulse rounded-2xl bg-surface-muted" />
      ) : boards.length === 0 ? (
        <p className="text-sm text-muted">{tc("empty")}</p>
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
          {boards.map((board) => (
            <li key={board.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-ink">
                  {board.shortName ?? board.nameEn ?? board.id}
                </span>
                <span className="block text-xs tabular-nums text-muted">
                  {board.id} · {board.category ?? "—"} · {board.region ?? "—"}
                </span>
              </span>
              <Badge variant="neutral">{board.status ?? "—"}</Badge>
              <Link
                href={`/admin/curriculum-explorer?board=${encodeURIComponent(board.id)}`}
                className={buttonStyles({ variant: "secondary", size: "sm" })}
              >
                {t("openInExplorer")}
              </Link>
              {canWrite && board.status !== "archived" ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setEditingId(board.id);
                    setForm({
                      code: board.id,
                      nameEn: board.nameEn ?? "",
                      nameHi: board.nameHi ?? "",
                      shortName: board.shortName ?? "",
                      category: (board.category as "central" | "state" | "other") ?? "central",
                      region: board.region ?? "",
                    });
                  }}
                >
                  {tc("edit")}
                </Button>
              ) : null}
              <RowActions
                canWrite={canWrite === true}
                archived={board.status === "archived"}
                busy={busyId !== null}
                onArchive={() => void act(board.id, () => archiveBoard(board.id), t("archived"))}
                onRestore={() => void act(board.id, () => restoreBoard(board.id), t("restored"))}
                labels={{
                  archive: tc("archive"),
                  restore: tc("restore"),
                  confirmArchive: tc("confirmArchive"),
                  cancel: tc("cancel"),
                }}
              />
            </li>
          ))}
        </ul>
      )}

      {canWrite ? (
        <form
          onSubmit={handleCreate}
          noValidate
          className="space-y-3 rounded-2xl border border-border bg-surface p-4"
          aria-busy={busyId === "create"}
        >
          <h3 className="font-display text-base font-extrabold text-ink">{t("addTitle")}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <AuthTextInput
              id="board-code"
              label={t("code")}
              required
              disabled={editingId !== null}
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              hint={t("codeHint")}
            />
            <AuthTextInput
              id="board-short"
              label={t("shortName")}
              required
              value={form.shortName}
              onChange={(e) => setForm({ ...form, shortName: e.target.value })}
            />
            <AuthTextInput
              id="board-en"
              label={t("nameEn")}
              required
              value={form.nameEn}
              onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
            />
            <AuthTextInput
              id="board-hi"
              label={t("nameHi")}
              required
              value={form.nameHi}
              onChange={(e) => setForm({ ...form, nameHi: e.target.value })}
            />
            <label className="text-sm font-bold text-ink">
              {t("category")}
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as typeof form.category })
                }
                className={cn(selectClass, "mt-1.5 w-full")}
              >
                <option value="central">central</option>
                <option value="state">state</option>
                <option value="other">other</option>
              </select>
            </label>
            <AuthTextInput
              id="board-region"
              label={t("region")}
              value={form.region}
              onChange={(e) => setForm({ ...form, region: e.target.value })}
              hint={tc("optional")}
            />
          </div>
          <Button type="submit" size="md" disabled={busyId !== null}>
            {busyId === "create" ? tc("saving") : editingId ? tc("saveChanges") : t("add")}
          </Button>
        </form>
      ) : null}
    </ManagerShell>
  );
}

export function StreamsManager() {
  const t = useTranslations("auth.curriculum.streams");
  const tc = useTranslations("auth.curriculum.common");
  const canWrite = useCanWrite();
  const [streams, setStreams] = useState<readonly StreamRecord[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState({ code: "", nameEn: "", nameHi: "", sortOrder: "0" });
  const [editingId, setEditingId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const result = await listStreams({ ...(status ? { status } : {}), limit: 50 });
      setStreams(result.streams);
      setError(null);
    } catch {
      setError(tc("loadError"));
    } finally {
      setLoading(false);
    }
  }, [status, tc]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await listStreams({ ...(status ? { status } : {}), limit: 50 });
        if (!cancelled) {
          setStreams(result.streams);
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
  }, [status, tc]);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setBusyId("create");
    setError(null);
    try {
      if (editingId) {
        await updateStream({
          id: editingId,
          nameEn: form.nameEn.trim(),
          nameHi: form.nameHi.trim(),
          sortOrder: Number(form.sortOrder) || 0,
        });
        setNotice(t("updated"));
        setEditingId(null);
        setForm({ code: "", nameEn: "", nameHi: "", sortOrder: "0" });
        await reload();
        return;
      }
      await createStream({
        code: form.code.trim().toLowerCase(),
        nameEn: form.nameEn.trim(),
        nameHi: form.nameHi.trim(),
        sortOrder: Number(form.sortOrder) || 0,
      });
      setNotice(t("created"));
      setForm({ code: "", nameEn: "", nameHi: "", sortOrder: "0" });
      await reload();
    } catch (caught) {
      setError(accountErrorCode(caught) === "already-exists" ? t("duplicate") : tc("saveError"));
    } finally {
      setBusyId(null);
    }
  }

  async function act(id: string, action: () => Promise<unknown>, done: string) {
    setBusyId(id);
    setError(null);
    try {
      await action();
      setNotice(done);
      await reload();
    } catch {
      setError(tc("saveError"));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <ManagerShell title={t("title")} intro={t("intro")}>
      <AuthErrorAlert message={error} />
      {error ? (
        <Button type="button" variant="secondary" size="md" onClick={() => void reload()}>
          {tc("retry")}
        </Button>
      ) : null}
      <AuthSuccessAlert message={notice} />
      <label className="text-sm font-semibold text-ink-soft">
        {tc("status")}{" "}
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className={cn(selectClass, "ml-1")}
        >
          <option value="">{tc("allStatuses")}</option>
          <option value="active">active</option>
          <option value="archived">archived</option>
        </select>
      </label>
      {loading ? (
        <div aria-busy="true" className="h-36 animate-pulse rounded-2xl bg-surface-muted" />
      ) : streams.length === 0 ? (
        <p className="text-sm text-muted">{tc("empty")}</p>
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
          {streams.map((stream) => (
            <li key={stream.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-ink">
                  {stream.nameEn ?? stream.id}
                </span>
                <span className="block text-xs tabular-nums text-muted">
                  {stream.id} · order {stream.sortOrder ?? "—"}
                </span>
              </span>
              <Badge variant="neutral">{stream.status ?? "—"}</Badge>
              {canWrite && stream.status !== "archived" ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setEditingId(stream.id);
                    setForm({
                      code: stream.id,
                      nameEn: stream.nameEn ?? "",
                      nameHi: stream.nameHi ?? "",
                      sortOrder: String(stream.sortOrder ?? 0),
                    });
                  }}
                >
                  {tc("edit")}
                </Button>
              ) : null}
              <RowActions
                canWrite={canWrite === true}
                archived={stream.status === "archived"}
                busy={busyId !== null}
                onArchive={() => void act(stream.id, () => archiveStream(stream.id), t("archived"))}
                onRestore={() => void act(stream.id, () => restoreStream(stream.id), t("restored"))}
                labels={{
                  archive: tc("archive"),
                  restore: tc("restore"),
                  confirmArchive: tc("confirmArchive"),
                  cancel: tc("cancel"),
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {canWrite ? (
        <form
          onSubmit={handleCreate}
          noValidate
          className="space-y-3 rounded-2xl border border-border bg-surface p-4"
          aria-busy={busyId === "create"}
        >
          <h3 className="font-display text-base font-extrabold text-ink">{t("addTitle")}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <AuthTextInput
              id="stream-code"
              label={t("code")}
              required
              disabled={editingId !== null}
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
            />
            <AuthTextInput
              id="stream-order"
              label={t("sortOrder")}
              type="number"
              value={form.sortOrder}
              onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
            />
            <AuthTextInput
              id="stream-en"
              label={t("nameEn")}
              required
              value={form.nameEn}
              onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
            />
            <AuthTextInput
              id="stream-hi"
              label={t("nameHi")}
              required
              value={form.nameHi}
              onChange={(e) => setForm({ ...form, nameHi: e.target.value })}
            />
          </div>
          <Button type="submit" size="md" disabled={busyId !== null}>
            {busyId === "create" ? tc("saving") : editingId ? tc("saveChanges") : t("add")}
          </Button>
        </form>
      ) : null}
    </ManagerShell>
  );
}

export function SubjectsManager() {
  const t = useTranslations("auth.curriculum.subjects");
  const tc = useTranslations("auth.curriculum.common");
  const canWrite = useCanWrite();
  const [subjects, setSubjects] = useState<readonly SubjectRecord[]>([]);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState({ code: "", nameEn: "", nameHi: "", sortOrder: "0" });
  const [editingId, setEditingId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const result = await listSubjects({
        ...(status ? { status } : {}),
        ...(search ? { search } : {}),
        limit: 50,
      });
      setSubjects(result.subjects);
      setError(null);
    } catch {
      setError(tc("loadError"));
    } finally {
      setLoading(false);
    }
  }, [status, search, tc]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await listSubjects({
          ...(status ? { status } : {}),
          ...(search ? { search } : {}),
          limit: 50,
        });
        if (!cancelled) {
          setSubjects(result.subjects);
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
  }, [status, search, tc]);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setBusyId("create");
    setError(null);
    try {
      if (editingId) {
        await updateSubject({
          id: editingId,
          nameEn: form.nameEn.trim(),
          nameHi: form.nameHi.trim(),
          sortOrder: Number(form.sortOrder) || 0,
        });
        setNotice(t("updated"));
        setEditingId(null);
        setForm({ code: "", nameEn: "", nameHi: "", sortOrder: "0" });
        await reload();
        return;
      }
      await createSubject({
        code: form.code.trim().toLowerCase(),
        nameEn: form.nameEn.trim(),
        nameHi: form.nameHi.trim(),
        sortOrder: Number(form.sortOrder) || 0,
      });
      setNotice(t("created"));
      setForm({ code: "", nameEn: "", nameHi: "", sortOrder: "0" });
      await reload();
    } catch (caught) {
      setError(accountErrorCode(caught) === "already-exists" ? t("duplicate") : tc("saveError"));
    } finally {
      setBusyId(null);
    }
  }

  async function act(id: string, action: () => Promise<unknown>, done: string) {
    setBusyId(id);
    setError(null);
    try {
      await action();
      setNotice(done);
      await reload();
    } catch (caught) {
      setError(
        accountErrorCode(caught) === "failed-precondition"
          ? tc("dependencyBlocked")
          : tc("saveError"),
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <ManagerShell title={t("title")} intro={t("intro")}>
      <AuthErrorAlert message={error} />
      {error ? (
        <Button type="button" variant="secondary" size="md" onClick={() => void reload()}>
          {tc("retry")}
        </Button>
      ) : null}
      <AuthSuccessAlert message={notice} />
      <FilterBar
        status={status}
        onStatus={setStatus}
        search={search}
        onSearch={setSearch}
        statuses={["draft", "published", "archived"]}
        labels={{ search: tc("search"), status: tc("status"), all: tc("allStatuses") }}
      />
      {loading ? (
        <div aria-busy="true" className="h-36 animate-pulse rounded-2xl bg-surface-muted" />
      ) : subjects.length === 0 ? (
        <p className="text-sm text-muted">{tc("empty")}</p>
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
          {subjects.map((subject) => (
            <li key={subject.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-ink">
                  {subject.nameEn ?? subject.id}
                </span>
                <span className="block text-xs tabular-nums text-muted">
                  {subject.id} · order {subject.sortOrder ?? "—"}
                  {subject.boardId ? ` · ${subject.boardId}` : ""}
                </span>
              </span>
              <Badge variant="neutral">{subject.status ?? "—"}</Badge>
              {canWrite && subject.status !== "archived" ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setEditingId(subject.id);
                    setForm({
                      code: subject.id,
                      nameEn: subject.nameEn ?? "",
                      nameHi: subject.nameHi ?? "",
                      sortOrder: String(subject.sortOrder ?? 0),
                    });
                  }}
                >
                  {tc("edit")}
                </Button>
              ) : null}
              <RowActions
                canWrite={canWrite === true}
                archived={subject.status === "archived"}
                busy={busyId !== null}
                onArchive={() =>
                  void act(subject.id, () => archiveSubject(subject.id), t("archived"))
                }
                onRestore={() =>
                  void act(subject.id, () => restoreSubject(subject.id), t("restored"))
                }
                labels={{
                  archive: tc("archive"),
                  restore: tc("restore"),
                  confirmArchive: tc("confirmArchive"),
                  cancel: tc("cancel"),
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {canWrite ? (
        <form
          onSubmit={handleCreate}
          noValidate
          className="space-y-3 rounded-2xl border border-border bg-surface p-4"
          aria-busy={busyId === "create"}
        >
          <h3 className="font-display text-base font-extrabold text-ink">{t("addTitle")}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <AuthTextInput
              id="subject-code"
              label={t("code")}
              required
              disabled={editingId !== null}
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
            />
            <AuthTextInput
              id="subject-order"
              label={t("sortOrder")}
              type="number"
              value={form.sortOrder}
              onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
            />
            <AuthTextInput
              id="subject-en"
              label={t("nameEn")}
              required
              value={form.nameEn}
              onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
            />
            <AuthTextInput
              id="subject-hi"
              label={t("nameHi")}
              required
              value={form.nameHi}
              onChange={(e) => setForm({ ...form, nameHi: e.target.value })}
            />
          </div>
          <Button type="submit" size="md" disabled={busyId !== null}>
            {busyId === "create" ? tc("saving") : editingId ? tc("saveChanges") : t("add")}
          </Button>
        </form>
      ) : null}
    </ManagerShell>
  );
}

export function ClassesManager() {
  const t = useTranslations("auth.curriculum.classes");
  const tc = useTranslations("auth.curriculum.common");
  const canWrite = useCanWrite();
  const [configs, setConfigs] = useState<readonly GradeConfigRecord[]>([]);
  const [streams, setStreams] = useState<readonly StreamRecord[]>([]);
  const [boardFilter, setBoardFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState({
    boardId: "cbse",
    grade: "6",
    displayOrder: "6",
    streamIds: [] as string[],
  });
  const [editingId, setEditingId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [configResult, streamResult] = await Promise.all([
        listGradeConfigs({ ...(boardFilter ? { boardId: boardFilter } : {}), limit: 50 }),
        listStreams({ limit: 50 }),
      ]);
      setConfigs(configResult.gradeConfigs);
      setStreams(streamResult.streams.filter((s) => s.status !== "archived"));
      setError(null);
    } catch {
      setError(tc("loadError"));
    } finally {
      setLoading(false);
    }
  }, [boardFilter, tc]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [configResult, streamResult] = await Promise.all([
          listGradeConfigs({ ...(boardFilter ? { boardId: boardFilter } : {}), limit: 50 }),
          listStreams({ limit: 50 }),
        ]);
        if (!cancelled) {
          setConfigs(configResult.gradeConfigs);
          setStreams(streamResult.streams.filter((s) => s.status !== "archived"));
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
  }, [boardFilter, tc]);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    if(!window.confirm(t("confirmClass",{board:form.boardId,grade:form.grade,streams:form.streamIds.join(", ")||"—"})))return;
    setBusyId("create");
    setError(null);
    try {
      if (editingId) {
        await updateGradeConfig({
          boardId: form.boardId.trim().toLowerCase(),
          grade: Number(form.grade),
          displayOrder: Number(form.displayOrder) || Number(form.grade),
          streamIds: form.streamIds,
        });
        setNotice(t("updated"));
        setEditingId(null);
        await reload();
        return;
      }
      await createGradeConfig({
        boardId: form.boardId.trim().toLowerCase(),
        grade: Number(form.grade),
        displayOrder: Number(form.displayOrder) || Number(form.grade),
        streamIds: form.streamIds,
      });
      setNotice(t("created"));
      await reload();
    } catch (caught) {
      setError(accountErrorCode(caught) === "already-exists" ? t("duplicate") : tc("saveError"));
    } finally {
      setBusyId(null);
    }
  }

  async function act(id: string, action: () => Promise<unknown>, done: string) {
    setBusyId(id);
    setError(null);
    try {
      await action();
      setNotice(done);
      await reload();
    } catch (caught) {
      setError(
        accountErrorCode(caught) === "failed-precondition"
          ? tc("dependencyBlocked")
          : tc("saveError"),
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <ManagerShell title={t("title")} intro={t("intro")}>
      <AuthErrorAlert message={error} />
      {error ? (
        <Button type="button" variant="secondary" size="md" onClick={() => void reload()}>
          {tc("retry")}
        </Button>
      ) : null}
      <AuthSuccessAlert message={notice} />
      <label className="text-sm font-semibold text-ink-soft">
        {t("boardFilter")}{" "}
        <input
          type="search"
          value={boardFilter}
          onChange={(e) => {const next=e.target.value.trim().toLowerCase(); if(next!==boardFilter){setLoading(true);setBoardFilter(next);}}}
          className={cn(selectClass, "ml-1 font-normal")}
          placeholder="cbse"
        />
      </label>
      {boardFilter && !loading && !error && <aside className="rounded-lg border border-border bg-brand-soft p-4">
       <strong>{t("dryRun",{board:boardFilter})}</strong>
       <p>{t("missing",{grades:GRADE_DEFINITIONS.filter(g=>!configs.some(c=>c.grade===g.id)).map(g=>g.id).join(", ")||"—"})}</p>
       <p>{t("inactive",{grades:configs.filter(c=>["inactive","archived","disabled"].includes(c.status??"")).map(c=>c.grade).join(", ")||"—"})}</p>
       <p className="text-sm">{t("setup")}</p>
      </aside>}
      {loading ? (
        <div aria-busy="true" className="h-36 animate-pulse rounded-2xl bg-surface-muted" />
      ) : configs.length === 0 ? (
        <p className="text-sm text-muted">{t("empty")}</p>
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
          {configs.map((config) => (
            <li key={config.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-ink">
                  {(config.boardId ?? "").toUpperCase()} · {t("row",{grade:config.grade??"—"})}
                </span>
                <span className="block text-xs tabular-nums text-muted">
                  {t("details",{order:config.displayOrder??"—",streams:config.streamIds.join(", ")||"—"})}
                </span>
              </span>
              <Badge variant="neutral">{config.status ?? "—"}</Badge>
              {canWrite && config.status !== "archived" ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setEditingId(config.id);
                    requestAnimationFrame(()=>document.getElementById("gc-board")?.scrollIntoView({block:"center"}));
                    setForm({
                      boardId: config.boardId ?? "",
                      grade: String(config.grade ?? 6),
                      displayOrder: String(config.displayOrder ?? config.grade ?? 6),
                      streamIds: [...config.streamIds],
                    });
                  }}
                >
                  {tc("edit")}
                </Button>
              ) : null}
              <RowActions
                canWrite={canWrite === true}
                archived={config.status === "archived"}
                busy={busyId !== null}
                onArchive={() =>
                  void act(config.id, () => archiveGradeConfig(config.id), t("archived"))
                }
                onRestore={() =>
                  void act(config.id, () => restoreGradeConfig(config.id), t("restored"))
                }
                labels={{
                  archive: tc("archive"),
                  restore: tc("restore"),
                  confirmArchive: tc("confirmArchive"),
                  cancel: tc("cancel"),
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {canWrite ? (
        <form
          onSubmit={handleCreate}
          noValidate
          className="space-y-3 rounded-2xl border border-border bg-surface p-4"
          aria-busy={busyId === "create"}
        >
          <h3 className="font-display text-base font-extrabold text-ink">{t("addTitle")}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <AuthTextInput
              id="gc-board" disabled={!!editingId}
              label={t("boardId")}
              required
              value={form.boardId}
              onChange={(e) => setForm({ ...form, boardId: e.target.value })}
            />
            <AuthTextInput
              id="gc-grade" min={1} max={12} disabled={!!editingId}
              label={t("grade")}
              type="number"
              required
              value={form.grade}
              onChange={(e) => setForm({ ...form, grade: e.target.value })}
            />
            <AuthTextInput
              id="gc-order"
              label={t("displayOrder")}
              type="number"
              value={form.displayOrder}
              onChange={(e) => setForm({ ...form, displayOrder: e.target.value })}
            />
          </div>
          {streams.length > 0 ? (
            <fieldset>
              <legend className="text-sm font-bold text-ink">{t("streams")}</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {streams.map((stream) => {
                  const checked = form.streamIds.includes(stream.id);
                  return (
                    <label
                      key={stream.id}
                      className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-semibold text-ink-soft"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setForm((f) => ({
                            ...f,
                            streamIds: checked
                              ? f.streamIds.filter((id) => id !== stream.id)
                              : [...f.streamIds, stream.id],
                          }))
                        }
                        className="size-4 accent-brand"
                      />
                      {stream.nameEn ?? stream.id}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ) : null}
          <Button type="submit" size="md" disabled={busyId !== null}>
            {busyId === "create" ? tc("saving") : editingId ? tc("saveChanges") : t("add")}
          </Button>
        </form>
      ) : null}
    </ManagerShell>
  );
}

export function CurriculumManager() {
  const t = useTranslations("auth.curriculum.curricula");
  const tc = useTranslations("auth.curriculum.common");
  const canWrite = useCanWrite();
  const [curricula, setCurricula] = useState<readonly CurriculumRecord[]>([]);
  const [subjects, setSubjects] = useState<readonly SubjectRecord[]>([]);
  const [streams, setStreams] = useState<readonly StreamRecord[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState({
    boardId: "cbse",
    grade: "6",
    streamId: "",
    academicYear: "2026-2027",
    version: "2026.1",
    titleEn: "",
    titleHi: "",
    subjectIds: [] as string[],
    status: "draft" as string,
  });
  const [editingId, setEditingId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [curResult, subResult, streamResult] = await Promise.all([
        listCurricula({ ...(status ? { status } : {}), limit: 50 }),
        listSubjects({ limit: 50 }),
        listStreams({ limit: 50 }),
      ]);
      setCurricula(curResult.curricula);
      setSubjects(subResult.subjects.filter((s) => s.status !== "archived"));
      setStreams(streamResult.streams.filter((s) => s.status !== "archived"));
      setError(null);
    } catch {
      setError(tc("loadError"));
    } finally {
      setLoading(false);
    }
  }, [status, tc]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [curResult, subResult, streamResult] = await Promise.all([
          listCurricula({ ...(status ? { status } : {}), limit: 50 }),
          listSubjects({ limit: 50 }),
          listStreams({ limit: 50 }),
        ]);
        if (!cancelled) {
          setCurricula(curResult.curricula);
          setSubjects(subResult.subjects.filter((s) => s.status !== "archived"));
          setStreams(streamResult.streams.filter((s) => s.status !== "archived"));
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
  }, [status, tc]);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setBusyId("create");
    setError(null);
    try {
      if (editingId) {
        await updateCurriculum({
          id: editingId,
          titleEn: form.titleEn.trim(),
          titleHi: form.titleHi.trim(),
          subjectIds: form.subjectIds,
          status: form.status as "draft" | "in_review" | "published" | "approved",
        });
        setNotice(t("updated"));
        setEditingId(null);
        await reload();
        return;
      }
      await createCurriculum({
        boardId: form.boardId.trim().toLowerCase(),
        grade: Number(form.grade),
        streamId: form.streamId || null,
        academicYear: form.academicYear.trim(),
        version: form.version.trim(),
        titleEn: form.titleEn.trim(),
        titleHi: form.titleHi.trim(),
        subjectIds: form.subjectIds,
      });
      setNotice(t("created"));
      await reload();
    } catch (caught) {
      const code = accountErrorCode(caught);
      setError(
        code === "already-exists"
          ? t("duplicate")
          : code === "invalid-argument"
            ? t("invalidRelation")
            : tc("saveError"),
      );
    } finally {
      setBusyId(null);
    }
  }

  async function act(id: string, action: () => Promise<unknown>, done: string) {
    setBusyId(id);
    setError(null);
    try {
      await action();
      setNotice(done);
      await reload();
    } catch {
      setError(tc("saveError"));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <ManagerShell title={t("title")} intro={t("intro")}>
      <AuthErrorAlert message={error} />
      {error ? (
        <Button type="button" variant="secondary" size="md" onClick={() => void reload()}>
          {tc("retry")}
        </Button>
      ) : null}
      <AuthSuccessAlert message={notice} />
      <label className="text-sm font-semibold text-ink-soft">
        {tc("status")}{" "}
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className={cn(selectClass, "ml-1")}
        >
          <option value="">{tc("allStatuses")}</option>
          {["draft", "in_review", "published", "approved", "archived"].map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </label>
      {loading ? (
        <div aria-busy="true" className="h-36 animate-pulse rounded-2xl bg-surface-muted" />
      ) : curricula.length === 0 ? (
        <p className="text-sm text-muted">{tc("empty")}</p>
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
          {curricula.map((curriculum) => (
            <li key={curriculum.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-ink">
                  {curriculum.titleEn ?? curriculum.id}
                </span>
                <span className="block text-xs tabular-nums text-muted">
                  {(curriculum.boardId ?? "").toUpperCase()} · Class {curriculum.grade ?? "—"}
                  {curriculum.streamId ? ` · ${curriculum.streamId}` : ""} ·{" "}
                  {curriculum.academicYear ?? "—"} · v{curriculum.version ?? "—"}
                </span>
                <span className="block truncate text-xs text-muted">
                  {(curriculum.subjectIds ?? []).join(", ")}
                </span>
              </span>
              <Badge variant="neutral">{curriculum.status ?? "—"}</Badge>
              {canWrite && curriculum.status !== "archived" ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setEditingId(curriculum.id);
                    setForm({
                      boardId: curriculum.boardId ?? "",
                      grade: String(curriculum.grade ?? 6),
                      streamId: curriculum.streamId ?? "",
                      academicYear: curriculum.academicYear ?? "",
                      version: curriculum.version ?? "",
                      titleEn: curriculum.titleEn ?? "",
                      titleHi: curriculum.titleHi ?? "",
                      subjectIds: [...curriculum.subjectIds],
                      status: curriculum.status ?? "draft",
                    });
                  }}
                >
                  {tc("edit")}
                </Button>
              ) : null}
              <RowActions
                canWrite={canWrite === true}
                archived={curriculum.status === "archived"}
                busy={busyId !== null}
                onArchive={() =>
                  void act(curriculum.id, () => archiveCurriculum(curriculum.id), t("archived"))
                }
                onRestore={() =>
                  void act(curriculum.id, () => restoreCurriculum(curriculum.id), t("restored"))
                }
                labels={{
                  archive: tc("archive"),
                  restore: tc("restore"),
                  confirmArchive: tc("confirmArchive"),
                  cancel: tc("cancel"),
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {canWrite ? (
        <form
          onSubmit={handleCreate}
          noValidate
          className="space-y-3 rounded-2xl border border-border bg-surface p-4"
          aria-busy={busyId === "create"}
        >
          <h3 className="font-display text-base font-extrabold text-ink">{t("addTitle")}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <AuthTextInput
              id="curr-board"
              label={t("boardId")}
              required
              value={form.boardId}
              onChange={(e) => setForm({ ...form, boardId: e.target.value })}
            />
            <AuthTextInput
              id="curr-grade"
              label={t("grade")}
              type="number"
              required
              value={form.grade}
              onChange={(e) => setForm({ ...form, grade: e.target.value })}
            />
            <label className="text-sm font-bold text-ink">
              {t("stream")}
              <select
                value={form.streamId}
                onChange={(e) => setForm({ ...form, streamId: e.target.value })}
                className={cn(selectClass, "mt-1.5 w-full")}
              >
                <option value="">{t("noStream")}</option>
                {streams.map((stream) => (
                  <option key={stream.id} value={stream.id}>
                    {stream.nameEn ?? stream.id}
                  </option>
                ))}
              </select>
            </label>
            <AuthTextInput
              id="curr-year"
              label={t("academicYear")}
              required
              value={form.academicYear}
              onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
            />
            <AuthTextInput
              id="curr-version"
              label={t("version")}
              required
              value={form.version}
              onChange={(e) => setForm({ ...form, version: e.target.value })}
            />
            <AuthTextInput
              id="curr-title-en"
              label={t("titleEn")}
              required
              value={form.titleEn}
              onChange={(e) => setForm({ ...form, titleEn: e.target.value })}
            />
            <AuthTextInput
              id="curr-title-hi"
              label={t("titleHi")}
              required
              value={form.titleHi}
              onChange={(e) => setForm({ ...form, titleHi: e.target.value })}
            />
          </div>
          <fieldset>
            <legend className="text-sm font-bold text-ink">{t("subjects")}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {subjects.map((subject) => {
                const checked = form.subjectIds.includes(subject.id);
                return (
                  <label
                    key={subject.id}
                    className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-semibold text-ink-soft"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setForm((f) => ({
                          ...f,
                          subjectIds: checked
                            ? f.subjectIds.filter((id) => id !== subject.id)
                            : [...f.subjectIds, subject.id],
                        }))
                      }
                      className="size-4 accent-brand"
                    />
                    {subject.nameEn ?? subject.id}
                  </label>
                );
              })}
            </div>
            {subjects.length === 0 ? (
              <p className="mt-1 text-xs text-muted">{t("noSubjects")}</p>
            ) : null}
          </fieldset>
          {editingId ? (
            <label className="block text-sm font-bold text-ink">
              {t("status")}
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className={cn(selectClass, "mt-1.5 w-full")}
              >
                {["draft", "in_review", "published", "approved"].map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <Button
            type="submit"
            size="md"
            disabled={busyId !== null || form.subjectIds.length === 0}
          >
            {busyId === "create" ? tc("saving") : editingId ? tc("saveChanges") : t("add")}
          </Button>
        </form>
      ) : null}
    </ManagerShell>
  );
}
