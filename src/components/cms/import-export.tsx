"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button, buttonStyles } from "@/components/ui/button";
import { AuthErrorAlert, AuthSuccessAlert } from "@/components/auth/auth-ui";
import { PageHeader, SectionTitle } from "@/components/admin/admin-ui";
import { ImportView } from "./import-view";
import { collectPages } from "@/components/admin/curriculum-explorer-utils";
import { listCurricula } from "@/services/accounts/curriculum-service";
import { listChapters, listTopics } from "@/services/cms/cms-service";

/**
 * Import & Export workspace (Phase 5J.4): the existing bulk content import
 * (dry-run/preview/confirm, templates) plus a safe academic-structure CSV
 * export generated from authorized list callables — chapters/topics only,
 * never answer keys or learner data.
 */
export function ImportExportWorkspace() {
  const t = useTranslations("auth.admin.importExport");
  return (
    <div className="space-y-8">
      <PageHeader title={t("title")} description={t("intro")} />
      <section aria-labelledby="import-bulk-title" className="space-y-3">
        <SectionTitle>{t("bulkTitle")}</SectionTitle>
        <p className="text-sm leading-6 text-muted">{t("bulkHint")}</p>
        <ImportView />
      </section>
      <section aria-labelledby="import-curriculum-title" className="space-y-3 rounded-2xl border border-border bg-surface px-4 py-4">
        <SectionTitle>{t("curriculumTitle")}</SectionTitle>
        <p className="text-sm leading-6 text-muted">{t("curriculumHint")}</p>
        <div>
          <Link href="/admin/curriculum-explorer" className={buttonStyles({ variant: "secondary", size: "md" })}>
            {t("openExplorer")}
          </Link>
        </div>
      </section>
      <ExportStructurePanel />
    </div>
  );
}

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function ExportStructurePanel() {
  const t = useTranslations("auth.admin.importExport");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function exportCsv() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const curricula = await collectPages((c) =>
        listCurricula({ limit: 50, ...(c ? { cursor: c } : {}) }).then((r) => ({ items: r.curricula, nextCursor: r.nextCursor })),
      );
      const header = [
        "curriculumId", "boardId", "grade", "streamId", "academicYear", "version",
        "chapterNumber", "chapterTitleEn", "chapterTitleHi",
        "topicNumber", "topicTitleEn", "topicTitleHi", "status",
      ];
      const rows: string[] = [header.join(",")];
      let exported = 0;
      for (const curriculum of curricula) {
        const chapters = await collectPages((c) =>
          listChapters({ curriculumId: curriculum.id, limit: 50, ...(c ? { cursor: c } : {}) }),
        );
        for (const chapter of chapters) {
          const topics = await collectPages((c) =>
            listTopics({ chapterId: chapter.id, limit: 50, ...(c ? { cursor: c } : {}) }),
          );
          if (topics.length === 0) {
            rows.push([
              curriculum.id, curriculum.boardId ?? "", curriculum.grade ?? "", curriculum.streamId ?? "",
              curriculum.academicYear ?? "", curriculum.version ?? "",
              chapter.chapterNumber ?? chapter.order ?? "", chapter.titleEn ?? "", chapter.titleHi ?? "",
              "", "", "", chapter.status ?? "",
            ].map(csvCell).join(","));
            exported += 1;
          } else {
            for (const topic of topics) {
              rows.push([
                curriculum.id, curriculum.boardId ?? "", curriculum.grade ?? "", curriculum.streamId ?? "",
                curriculum.academicYear ?? "", curriculum.version ?? "",
                chapter.chapterNumber ?? chapter.order ?? "", chapter.titleEn ?? "", chapter.titleHi ?? "",
                topic.order ?? "", topic.titleEn ?? "", topic.titleHi ?? "", topic.status ?? "",
              ].map(csvCell).join(","));
              exported += 1;
            }
          }
        }
      }
      const blob = new Blob([rows.join("\r\n")], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "gyanichacha-academic-structure.csv";
      link.click();
      URL.revokeObjectURL(url);
      setNotice(t("exported", { count: exported }));
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "";
      setError(message && message.length < 240 && !message.startsWith("FirebaseError") ? message : t("exportError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="export-title" className="space-y-3 rounded-2xl border border-border bg-surface px-4 py-4">
      <SectionTitle>{t("exportTitle")}</SectionTitle>
      <p className="text-sm leading-6 text-muted">{t("exportHint")}</p>
      <AuthErrorAlert message={error} />
      <AuthSuccessAlert message={notice} />
      <Button type="button" size="md" disabled={busy} onClick={() => void exportCsv()}>
        {busy ? t("exporting") : t("exportButton")}
      </Button>
    </section>
  );
}
