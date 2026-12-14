"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import {
  AuthErrorAlert,
  AuthSuccessAlert,
  AuthTextInput,
  DevEnvironmentNotice,
} from "@/components/auth/auth-ui";
import { useAuth } from "@/components/auth/auth-provider";
import { StatusBadge } from "./shared";
import {
  getContributorProfile,
  getMyContributorApplication,
  listMyNotifications,
  markNotificationRead,
  submitContributorApplication,
  accountErrorCode,
  type AppNotification,
  type ContributorApplication,
} from "@/services/cms/cms-service";

/**
 * Contributor application + studio home (Phase 5I foundation). Application
 * collects only professional/acknowledgement fields — adult attestation is
 * a self-declaration, never represented as verified identity. Approved
 * contributors land here via the centralized resolver.
 */

export function ContributorApplicationView() {
  const t = useTranslations("auth.cms.contributor");
  const te = useTranslations("auth.errors");
  const router = useRouter();
  const { status, user } = useAuth();
  const [existing, setExisting] = useState<ContributorApplication | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState({
    displayName: "",
    biography: "",
    qualifications: "",
    experience: "",
    subjects: "",
    boards: "",
    classes: "",
    languages: "en,hi",
    portfolioUrl: "",
    guidelines: false,
    copyright: false,
    adult: false,
  });

  const loadExisting = useCallback(async () => {
    try {
      const result = await getMyContributorApplication();
      setExisting(result.application);
    } catch {
      setExisting(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
      return;
    }
    if (status === "authenticated" || status === "verification-required") {
      let cancelled = false;
      (async () => {
        try {
          const result = await getMyContributorApplication();
          if (!cancelled) setExisting(result.application);
        } catch {
          if (!cancelled) setExisting(null);
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
      return () => {
        cancelled = true;
      };
    }
  }, [status, router]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await submitContributorApplication({
        displayName: form.displayName.trim(),
        biography: form.biography.trim(),
        qualifications: form.qualifications.trim(),
        experience: form.experience.trim(),
        subjectsExpertise: form.subjects
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        preferredBoards: form.boards
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        preferredClasses: form.classes
          .split(",")
          .map((s) => Number(s.trim()))
          .filter((n) => Number.isInteger(n) && n >= 1 && n <= 12),
        contentLanguages: form.languages
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        portfolioUrl: form.portfolioUrl.trim() || undefined,
        acknowledgeGuidelines: form.guidelines,
        acknowledgeCopyright: form.copyright,
        attestAdult: form.adult,
      });
      setNotice(t("applied"));
      await loadExisting();
    } catch (caught) {
      const code = accountErrorCode(caught);
      setError(code === "already-exists" ? t("duplicate") : te("unknown"));
    } finally {
      setBusy(false);
    }
  }

  if (status === "initializing" || loading) {
    return (
      <div aria-busy="true" role="status" className="space-y-3">
        <p className="text-sm font-semibold text-muted">{t("loading")}</p>
        <div className="h-28 animate-pulse rounded-2xl bg-surface-muted" />
      </div>
    );
  }

  if (existing) {
    return (
      <section className="space-y-4" aria-labelledby="application-status-title">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="application-status-title"
            className="font-display text-lg font-extrabold text-ink"
          >
            {t("yourApplication")}
          </h2>
          <StatusBadge status={existing.status} />
        </div>
        <p className="text-sm leading-6 text-muted">{t("applicationStatusBody")}</p>
        {existing.reviewerNote ? (
          <p className="rounded-xl border border-border bg-surface px-4 py-3 text-sm font-semibold text-ink-soft">
            {existing.reviewerNote}
          </p>
        ) : null}
        {existing.status === "approved" ? (
          <Link href="/contributor" className={buttonStyles({ size: "md" })}>
            {t("openStudio")} <Icon name="arrow-right" size={16} />
          </Link>
        ) : null}
      </section>
    );
  }

  const checkbox = (label: string, checked: boolean, onChange: (v: boolean) => void) => (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-ink-soft">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4 accent-brand"
      />
      {label}
    </label>
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-4" aria-busy={busy}>
      <DevEnvironmentNotice />
      <AuthErrorAlert message={error} />
      <AuthSuccessAlert message={notice} />
      <p className="text-sm leading-6 text-muted">
        {t("applyIntro")} {user?.email ? `(${user.email})` : ""}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <AuthTextInput
          id="ca-name"
          label={t("displayName")}
          value={form.displayName}
          onChange={(e) => setForm({ ...form, displayName: e.target.value })}
          required
        />
        <AuthTextInput
          id="ca-portfolio"
          label={t("portfolioUrl")}
          type="url"
          value={form.portfolioUrl}
          onChange={(e) => setForm({ ...form, portfolioUrl: e.target.value })}
        />
        <AuthTextInput
          id="ca-subjects"
          label={t("subjects")}
          value={form.subjects}
          onChange={(e) => setForm({ ...form, subjects: e.target.value })}
          hint={t("commaHint")}
          required
        />
        <AuthTextInput
          id="ca-boards"
          label={t("boards")}
          value={form.boards}
          onChange={(e) => setForm({ ...form, boards: e.target.value })}
          hint={t("commaHint")}
          required
        />
        <AuthTextInput
          id="ca-classes"
          label={t("classes")}
          value={form.classes}
          onChange={(e) => setForm({ ...form, classes: e.target.value })}
          hint={t("classesHint")}
          required
        />
        <AuthTextInput
          id="ca-langs"
          label={t("languages")}
          value={form.languages}
          onChange={(e) => setForm({ ...form, languages: e.target.value })}
          required
        />
      </div>
      <label className="block text-sm font-semibold text-ink-soft">
        {t("biography")}
        <textarea
          rows={4}
          required
          className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink"
          value={form.biography}
          onChange={(e) => setForm({ ...form, biography: e.target.value })}
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-ink-soft">
          {t("qualifications")}
          <textarea
            rows={3}
            required
            className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink"
            value={form.qualifications}
            onChange={(e) => setForm({ ...form, qualifications: e.target.value })}
          />
        </label>
        <label className="block text-sm font-semibold text-ink-soft">
          {t("experience")}
          <textarea
            rows={3}
            className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink"
            value={form.experience}
            onChange={(e) => setForm({ ...form, experience: e.target.value })}
          />
        </label>
      </div>
      {checkbox(t("ackGuidelines"), form.guidelines, (v) => setForm({ ...form, guidelines: v }))}
      {checkbox(t("ackCopyright"), form.copyright, (v) => setForm({ ...form, copyright: v }))}
      {checkbox(t("ackAdult"), form.adult, (v) => setForm({ ...form, adult: v }))}
      <p className="text-xs leading-5 text-muted">{t("attestationNote")}</p>
      <Button
        type="submit"
        size="lg"
        disabled={busy || !form.guidelines || !form.copyright || !form.adult}
      >
        {busy ? t("submitting") : t("submitApplication")}
      </Button>
    </form>
  );
}

export function NotificationsPanel() {
  const t = useTranslations("auth.cms.common");
  const [items, setItems] = useState<readonly AppNotification[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await listMyNotifications(false);
      setItems(result.notifications);
      setError(null);
    } catch {
      setError(t("loadError"));
    }
  }, [t]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await listMyNotifications(false);
        if (!cancelled) {
          setItems(result.notifications);
          setError(null);
        }
      } catch {
        if (!cancelled) setError(t("loadError"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [t]);

  return (
    <section aria-labelledby="notifications-title" className="space-y-3">
      <h3 id="notifications-title" className="font-display text-base font-extrabold text-ink">
        {t("notifications")}
      </h3>
      <AuthErrorAlert message={error} />
      {items.length === 0 ? (
        <p className="text-sm text-muted">{t("noNotifications")}</p>
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
          {items.map((n) => (
            <li key={n.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-ink">{n.title ?? n.type}</span>
                <span className="block text-xs text-muted">{n.body}</span>
              </span>
              {!n.read ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    void markNotificationRead(n.id)
                      .then(load)
                      .catch(() => undefined)
                  }
                >
                  {t("markRead")}
                </Button>
              ) : (
                <Badge variant="neutral">{t("read")}</Badge>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function ContributorHome() {
  const t = useTranslations("auth.cms.contributor");
  const { user } = useAuth();
  const [scopes, setScopes] = useState<
    readonly {
      boardId: string;
      grade: number | null;
      subjectId: string | null;
      curriculumId: string | null;
    }[]
  >([]);
  const [profileStatus, setProfileStatus] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await getContributorProfile();
        if (!cancelled && result.profile) {
          setScopes(result.profile.scopes);
          setProfileStatus(result.profile.status);
        }
      } catch {
        // Non-contributor sessions are redirected by the page guard.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const links: readonly { href: string; labelKey: string }[] = [
    { href: "/contributor/videos", labelKey: "linkVideos" },
    { href: "/contributor/notes", labelKey: "linkNotes" },
    { href: "/contributor/questions", labelKey: "linkQuestions" },
    { href: "/contributor/submissions", labelKey: "linkSubmissions" },
    { href: "/contributor/profile", labelKey: "linkProfile" },
  ];

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-border bg-surface px-4 py-4">
        <h2 className="font-display text-lg font-extrabold text-ink">{t("welcome")}</h2>
        <p className="mt-1 text-sm text-muted">
          {user?.email ?? ""} {profileStatus ? `· ${profileStatus}` : ""}
        </p>
        {scopes.length > 0 ? (
          <ul className="mt-3 flex flex-wrap gap-2">
            {scopes.map((scope, i) => (
              <li key={i}>
                <Badge variant="brand">
                  {scope.boardId}
                  {scope.grade ? ` · Class ${scope.grade}` : ""}
                  {scope.subjectId ? ` · ${scope.subjectId}` : ""}
                </Badge>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted">{t("noScopes")}</p>
        )}
      </section>
      <nav aria-label={t("studioNav")} className="grid gap-2 sm:grid-cols-2">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={buttonStyles({
              variant: "secondary",
              size: "md",
              className: "justify-start",
            })}
          >
            {t(link.labelKey as never)}
            <Icon name="arrow-right" size={16} />
          </Link>
        ))}
      </nav>
      <NotificationsPanel />
    </div>
  );
}

export function ContributorProfileView() {
  const t = useTranslations("auth.cms.contributor");
  const [scopes, setScopes] = useState<
    readonly {
      boardId: string;
      grade: number | null;
      subjectId: string | null;
      curriculumId: string | null;
    }[]
  >([]);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await getContributorProfile();
        if (!cancelled && result.profile) {
          setScopes(result.profile.scopes);
          setStatus(result.profile.status);
        }
      } catch {
        // page guard handles non-contributors
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-surface px-4 py-4">
      <h2 className="font-display text-lg font-extrabold text-ink">{t("profileTitle")}</h2>
      <p className="text-sm text-muted">
        {t("profileStatus")}: <StatusBadge status={status} />
      </p>
      <p className="text-sm leading-6 text-muted">{t("guidelinesBody")}</p>
      <ul className="flex flex-wrap gap-2">
        {scopes.map((scope, i) => (
          <li key={i}>
            <Badge variant="brand">
              {scope.boardId}
              {scope.grade ? ` · Class ${scope.grade}` : ""}
              {scope.subjectId ? ` · ${scope.subjectId}` : ""}
            </Badge>
          </li>
        ))}
      </ul>
    </section>
  );
}
