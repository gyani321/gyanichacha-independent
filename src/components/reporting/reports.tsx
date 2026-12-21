"use client";
import { useState, useRef } from "react";
import { flushSync } from "react-dom";
import { useLocale } from "next-intl";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { useGuardedLoader, useLearnerId } from "@/components/learning/use-learner";
import { Notice, Metrics, heading, panel, field, useCopy, insights, type Summary } from "./shared";
type Entry = {
  id: string;
  kind: string;
  created: number;
  shared: boolean;
  period: { from: string; to: string };
};
type History = {
  items: Entry[];
  more: boolean;
  recipient: boolean;
  available: boolean;
  weekly: boolean;
  monthly: boolean;
};
type Report = { kind: string; created: number; template: string; summary: Summary };
export function ReportSheet({ report }: { report: Report }) {
  const t = useCopy(),
    locale = useLocale();
  return (
    <article className={panel} id="report-sheet">
      <Logo />
      <h1 className="font-display text-2xl font-bold text-brand-strong">
        {report.kind === "weekly"
          ? t("Weekly progress report", "साप्ताहिक प्रगति रिपोर्ट")
          : report.kind === "monthly"
            ? t("Monthly progress report", "मासिक प्रगति रिपोर्ट")
            : t("Progress report", "प्रगति रिपोर्ट")}
      </h1>
      <p className="text-sm">
        {t("Generated", "बनने का समय")} ·{" "}
        {new Date(report.created).toLocaleString(locale, { timeZone: report.summary.context.zone })}
      </p>
      <Metrics
        s={report.summary}
        compact={report.template === "compact" && report.kind !== "monthly"}
      />
      <p className="text-xs text-muted">
        {t(
          "Private academic snapshot. Keep downloaded copies secure. Current access may change which next steps are shown.",
          "निजी शैक्षिक विवरण। डाउनलोड की गई प्रति सुरक्षित रखें। अनुमति बदलने पर अगले कदम बदल सकते हैं।",
        )}
      </p>
    </article>
  );
}
export function Reports({ shared = false }: { shared?: boolean }) {
  const t = useCopy(),
    locale = useLocale(),
    learnerId = useLearnerId(),
    scope = learnerId ? { learnerId } : {};
  const [page, setPage] = useState(0);
  const load = useGuardedLoader(async () => {
    if (shared) {
      const [report, token] = window.location.hash.slice(1).split(".");
      return { report: await insights<Report>({ op: "redeem", report, token }), id: report, token };
    }
    return { history: await insights<History>({ op: "history", page, ...scope }) };
  });
  if (!load.data) return <Notice retry={load.error ? load.reload : undefined} />;
  return (
    <ReportBody
      key={shared ? "shared" : page}
      start={load.data}
      scope={scope}
      page={page}
      change={(n) => {
        setPage(n);
        load.reload();
      }}
      t={t}
      locale={locale}
    />
  );
}
function ReportBody({
  start,
  scope,
  page,
  change,
  t,
  locale,
}: {
  start: { history?: History; report?: Report; id?: string; token?: string };
  scope: { learnerId?: string };
  page: number;
  change: (n: number) => void;
  t: ReturnType<typeof useCopy>;
  locale: string;
}) {
  const [history, list] = useState(start.history),
    [report, setReport] = useState(start.report),
    [id, select] = useState(start.id);
  const [notice, message] = useState(""),
    [busy, setBusy] = useState(false),
    [link, setLink] = useState("");
  const request = useRef("");
  const read = (report: string) =>
    insights<Report>(
      start.token ? { op: "redeem", report, token: start.token } : { op: "read", report, ...scope },
    );
  async function run(task: () => Promise<void>) {
    setBusy(true);
    message("");
    setLink("");
    try {
      await task();
    } catch {
      setReport(undefined);
      message(
        t(
          "Access unavailable. Check the report and try again.",
          "रिपोर्ट उपलब्ध नहीं है। जाँचकर फिर कोशिश करें।",
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  async function open(r: string) {
    const value = await read(r);
    setReport(value);
    select(r);
    requestAnimationFrame(() =>
      document.getElementById("report-actions")?.scrollIntoView({ block: "start" }),
    );
  }
  async function refresh() {
    list(await insights<History>({ op: "history", page, ...scope }));
  }
  async function exportFile(pdf: boolean) {
    const value = await read(id!);
    flushSync(() => setReport(value));
    await document.fonts.ready;
    if (pdf) await (await import("./pdf")).downloadReport(document.getElementById("report-sheet")!);
    else window.print();
  }
  return (
    <fieldset disabled={busy} className="min-w-0 space-y-5" aria-busy={busy}>
      {history && (
        <section className={panel + " print:hidden"}>
          <h1 className={heading}>{t("Progress reports", "प्रगति रिपोर्ट")}</h1>
          {history.available ? (
            <>
              <p>
                {t(
                  "Weekly and monthly reports cover the last complete calendar period. Dates follow your study timezone.",
                  "साप्ताहिक और मासिक रिपोर्ट पिछली पूरी अवधि की हैं। तारीखें आपके समय क्षेत्र के अनुसार हैं।",
                )}
              </p>
              <form
                className="flex flex-wrap items-end gap-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = new FormData(e.currentTarget),
                    kind = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
                  void run(async () => {
                    request.current ||= crypto.randomUUID();
                    const result = await insights<{ report: string }>({
                      op: "generate",
                      kind,
                      locale,
                      filter:
                        kind === "custom"
                          ? { period: "custom", from: form.get("from"), to: form.get("to") }
                          : { period: "week" },
                      requestId: request.current,
                      ...scope,
                    });
                    request.current = "";
                    await refresh();
                    await open(result.report);
                  });
                }}
              >
                {history.weekly && (
                  <Button type="submit" formNoValidate value="weekly">
                    {t("Weekly report", "साप्ताहिक रिपोर्ट")}
                  </Button>
                )}
                {history.monthly && (
                  <Button type="submit" formNoValidate value="monthly" variant="secondary">
                    {t("Monthly report", "मासिक रिपोर्ट")}
                  </Button>
                )}
                <label>
                  {t("From", "से")}
                  <input type="date" name="from" required className={field} />
                </label>
                <label>
                  {t("To", "तक")}
                  <input type="date" name="to" required className={field} />
                </label>
                <Button type="submit" value="custom" variant="soft">
                  {t("Custom report", "चुनी अवधि")}
                </Button>
              </form>
            </>
          ) : (
            <p>{t("Reports disabled", "रिपोर्ट बंद हैं")}</p>
          )}
          <p className="text-sm">
            {history.recipient
              ? t("Verified guardian · local sharing only", "सत्यापित अभिभावक · केवल स्थानीय साझाकरण")
              : t("External sharing is disabled.", "बाहरी साझाकरण बंद है।")}
          </p>
          <details>
            <summary className="cursor-pointer font-bold">
              {t("Report history", "रिपोर्ट इतिहास")} ({history.items.length})
            </summary>
            {!history.items.length && <p>{t("No saved reports.", "कोई सहेजी रिपोर्ट नहीं।")}</p>}
            {history.items.map((h) => (
              <div className="flex flex-wrap items-center gap-2 border-b py-2" key={h.id}>
                <Button variant="ghost" onClick={() => void run(() => open(h.id))}>
                  {h.kind === "weekly"
                    ? t("Weekly", "साप्ताहिक")
                    : h.kind === "monthly"
                      ? t("Monthly", "मासिक")
                      : t("On demand", "चुनी अवधि")}{" "}
                  · {h.period.from} – {h.period.to} · {new Date(h.created).toLocaleString(locale)}
                </Button>
                {!scope.learnerId && (
                  <>
                    {history.recipient && (
                      <Button
                        variant="secondary"
                        onClick={() =>
                          void run(async () => {
                            const r = await insights<{ token: string }>({
                              op: "share",
                              report: h.id,
                            });
                            setLink(
                              location.origin +
                                "/" +
                                locale +
                                "/report-access#" +
                                h.id +
                                "." +
                                r.token,
                            );
                            await refresh();
                          })
                        }
                      >
                        {t("Create guardian link", "अभिभावक लिंक बनाएँ")}
                      </Button>
                    )}
                    {h.shared && (
                      <Button
                        variant="ghost"
                        onClick={() =>
                          void run(async () => {
                            await insights({ op: "revoke", report: h.id });
                            await refresh();
                          })
                        }
                      >
                        {t("Revoke", "रद्द करें")}
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      onClick={() => {
                        if (confirm(t("Delete this snapshot?", "यह रिपोर्ट मिटाएँ?")))
                          void run(async () => {
                            await insights({ op: "delete", report: h.id });
                            setReport(undefined);
                            await refresh();
                          });
                      }}
                    >
                      {t("Delete", "मिटाएँ")}
                    </Button>
                  </>
                )}
              </div>
            ))}
            {page > 0 && <Button onClick={() => change(page - 1)}>{t("Previous", "पिछला")}</Button>}
            {history.more && <Button onClick={() => change(page + 1)}>{t("Next", "अगला")}</Button>}
          </details>
          {link && (
            <label>
              {t(
                "Valid for up to 24 hours. Share only with the verified guardian.",
                "अधिकतम 24 घंटे मान्य। केवल सत्यापित अभिभावक से साझा करें।",
              )}
              <input className={field} readOnly value={link} onFocus={(e) => e.target.select()} />
            </label>
          )}
        </section>
      )}
      <div role="status" className="print:hidden">
        {busy ? t("Working…", "कृपया प्रतीक्षा करें…") : notice}
      </div>
      {report && (
        <>
          <p className="print:hidden text-sm">{t("Download saves an image. For searchable text use Print report and choose Save as PDF, or read the HTML below.","डाउनलोड में चित्र है। खोजने योग्य पाठ के लिए प्रिंट में PDF चुनें या नीचे HTML पढ़ें।")}</p>
          <div id="report-actions" className="flex scroll-mt-16 flex-wrap gap-3 print:hidden">
            <Button onClick={() => void run(() => exportFile(true))}>
              {t("Download PDF", "PDF डाउनलोड करें")}
            </Button>
            <Button variant="secondary" onClick={() => void run(() => exportFile(false))}>
              {t("Print report", "रिपोर्ट प्रिंट करें")}
            </Button>
          </div>
          <ReportSheet report={report} />
        </>
      )}
    </fieldset>
  );
}
