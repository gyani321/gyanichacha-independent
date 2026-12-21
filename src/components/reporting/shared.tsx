"use client";
import { useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { callBackend } from "@/lib/firebase/callable-transport";
import type { aggregate } from "../../../functions/src/modules/reporting/analytics";
import type { Policy, Prefs } from "../../../functions/src/modules/reporting/model";
export type { Policy, Prefs };
export type Summary = Omit<ReturnType<typeof aggregate>, "evidence" | "suggestions"> & {
  suggestions: {
    title: string;
    reason: string;
    missed: number;
    sample: number;
    href: string | null;
  }[];
};
export type Choice = { id: string; name: string };
export type View = Summary & {
  prefs: Prefs;
  menu: Record<"subjects" | "chapters" | "topics", Choice[]>;
};
export const insights = <T,>(payload: object) => callBackend<object, T>("studentInsights", payload);
export const panel =
  "min-w-0 space-y-4 rounded-2xl border border-border bg-white p-4 shadow-sm sm:p-6 print:border-0 print:p-0 print:shadow-none";
export const field =
  "mt-1 block w-full min-w-0 rounded-lg border border-stone-300 bg-white px-3 py-2 text-base text-ink focus:outline-brand";
export const heading = "font-display text-xl font-bold text-brand-strong";
export const grid = "grid gap-3 sm:grid-cols-2 lg:grid-cols-3";
export function useCopy() {
  const hi = useLocale() === "hi";
  return (a: string, b: string) => (hi ? b : a);
}
export function Notice({ retry }: { retry?: () => void }) {
  const t = useCopy();
  return (
    <p className={panel} role="status">
      {retry ? (
        <>
          {t(
            "Unable to load. Check your access and try again.",
            "जानकारी नहीं मिली। अनुमति जाँचकर फिर कोशिश करें।",
          )}{" "}
          <Button onClick={retry}>{t("Retry", "फिर कोशिश करें")}</Button>
        </>
      ) : (
        t("Loading…", "लोड हो रहा है…")
      )}
    </p>
  );
}
export function Cards({ items }: { items: [string, string | number][] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label} className="rounded-xl border border-[#d6dece] bg-[#f5f7f1] px-4 py-3">
          <dt className="text-sm text-[#465444]">{label}</dt>
          <dd className="mt-1 text-2xl font-bold tabular-nums text-[#193629]">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
export const pct = (n: number | null) => (n === null ? "—" : n + "%");
export function Bars({
  title,
  items,
  max = 100,
}: {
  title: string;
  items: [string, number | null, string][];
  max?: number;
}) {
  const t = useCopy();
  return (
    <section className="min-w-0 space-y-3">
      <h3 className="font-bold">{title}</h3>
      {!items.length && (
        <p className="text-sm text-muted">
          {t("No records in this period.", "इस अवधि में रिकॉर्ड नहीं है।")}
        </p>
      )}
      {items.map(([label, n, caption], i) => (
        <div key={i} className="space-y-1">
          <div className="flex flex-wrap justify-between gap-x-3 text-sm">
            <span>{label}</span>
            <strong>{caption}</strong>
          </div>
          <div aria-hidden className="h-2 overflow-hidden rounded-full bg-[#e4e8d9]">
            <div
              className="h-full rounded-full bg-[#285a42]"
              style={{ width: Math.min(100, (100 * (n ?? 0)) / Math.max(1, max)) + "%" }}
            />
          </div>
        </div>
      ))}
    </section>
  );
}
export function Metrics({ s, compact = false }: { s: Summary; compact?: boolean }) {
  const t = useCopy(),
    m = s.summary;
  const duration = (n: number | null) =>
    n === null
      ? "—"
      : Math.floor(n / 60) + " " + t("min", "मि.") + " " + (n % 60) + " " + t("s", "से.");
  const reasons: Record<string, string> = {
    revise: t("Revisit the explanation", "व्याख्या दोहराएँ"),
    resume: t("Continue your unfinished lesson", "अधूरा पाठ पूरा करें"),
    chapter: t("Take the next step in a chapter you started", "शुरू किए अध्याय का अगला पाठ पढ़ें"),
    review: t("Review a lesson completed in this period", "इस अवधि में पूरा पाठ दोहराएँ"),
    practice: t("Try an available assessment in your curriculum", "अपने पाठ्यक्रम में उपलब्ध अभ्यास करें"),
    streak: t("Continue your learning routine when convenient", "सुविधानुसार पढ़ाई जारी रखें"),
  };
  const rows = s.weekly.slice(-8);
  const strong = s.areas.filter((a) => a.n >= 5 && Number(a.accuracy) >= 80);
  return (
    <>
      <p className="text-sm font-semibold">
        {s.context.board.toUpperCase()} · {t("Class", "कक्षा")} {s.context.grade} {s.context.stream}{" "}
        · {s.period.from} – {s.period.to} · {s.context.zone}
      </p>
      {s.partial && (
        <p role="status">
          {t(
            "Partial sample. Some records exceed the read limit or lack historical context.",
            "आंशिक नमूना। कुछ रिकॉर्ड सीमा से बाहर हैं या पुराने संदर्भ उपलब्ध नहीं हैं।",
          )}
        </p>
      )}
      {!m.days && (
        <p className="rounded-xl bg-[#f5f0e6] p-3">
          {t(
            "No recorded learning activity for these dates.",
            "इन तारीखों में अध्ययन गतिविधि दर्ज नहीं है।",
          )}
        </p>
      )}
      <Cards
        items={[
          [t("Active days", "सक्रिय दिन"), m.days],
          [t("Recorded study time", "दर्ज अध्ययन समय"), duration(m.seconds)],
          [t("Lessons completed", "पूरे पाठ"), m.lessons],
          [t("Chapters completed", "पूरे अध्याय"), m.chapters],
          [t("Attempts", "प्रयास"), m.attempts],
          [t("Submitted", "जमा किए"), m.submitted],
          [t("Awaiting grading", "जाँच बाकी"), m.pending],
          [t("Average score", "औसत अंक") + " · n=" + m.graded, pct(m.average)],
        ]}
      />
      <p className="text-sm">
        {t("Current coverage", "वर्तमान प्रगति")} · {s.coverage}/{s.total} (
        {pct(s.total ? Math.round((s.coverage * 100) / s.total) : null)}) ·{" "}
        {t("Current streak", "वर्तमान क्रम")} {s.streak} ·{" "}
        {t("Account totals for this period", "इस अवधि के खाते के कुल")} · XP {s.xp} · GyaniCoins{" "}
        {s.coins} · {t("Achievements", "उपलब्धियाँ")} {s.badges}
      </p>
      <p className="text-sm text-muted">
        {t(
          "A dash means unavailable. Study time is capped by the server and does not measure attention. Scores average finalized attempts. Small samples do not establish mastery.",
          "डैश का अर्थ जानकारी उपलब्ध नहीं है। दर्ज समय ध्यान का माप नहीं है। औसत में केवल जाँचे प्रयास हैं। छोटे नमूने से दक्षता सिद्ध नहीं होती।",
        )}
      </p>
      <section
        id="recommendations"
        className="space-y-2 rounded-xl border-l-4 border-[#a66b40] bg-[#f5f0e6] p-4"
      >
        <h2 className={heading}>{t("Next learning steps", "अगले अध्ययन कदम")}</h2>
        {!s.suggestions.length && (
          <p>{t("More learning evidence is needed.", "अभी पर्याप्त जानकारी नहीं है।")}</p>
        )}
        {s.suggestions.map((r, i) => (
          <p key={i} className="text-sm leading-6">
            {reasons[r.reason]}{" "}
            {r.sample > 0 &&
              " · " +
                r.missed +
                "/" +
                r.sample +
                " " +
                t("recent answers incorrect", "हाल के उत्तर गलत")}{" "}
            ·{" "}
            {r.href ? (
              <Link className="font-semibold underline" href={r.href}>
                {r.title}
              </Link>
            ) : (
              <strong>{r.title}</strong>
            )}
          </p>
        ))}
      </section>
      <section id="subjects" className="space-y-3">
        <h2 className={heading}>{t("Subject performance", "विषयवार प्रदर्शन")}</h2>
        <table className="w-full text-left text-sm">
          <thead>
            <tr>
              {[
                t("Subject", "विषय"),
                t("Coverage", "प्रगति"),
                t("Graded", "जाँचे"),
                t("Average", "औसत"),
              ].map((x) => (
                <th key={x} className="py-2">
                  {x}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {s.performance.map((r, i) => (
              <tr className="border-t border-border" key={i}>
                <th className="py-3">{r.name}</th>
                <td>
                  {r.done}/{r.total}
                </td>
                <td>{r.n}</td>
                <td>{pct(r.average)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!s.performance.length && <p>{t("No eligible subjects.", "कोई उपलब्ध विषय नहीं।")}</p>}
      </section>
      <div id="activity" className="grid min-w-0 gap-5 md:grid-cols-2 print:grid-cols-2">
        <Bars
          title={t("Topic accuracy", "विषयवस्तु की सटीकता")}
          items={s.areas.map((a) => [a.name, a.accuracy, pct(a.accuracy) + " · n=" + a.n])}
        />
        <Bars
          title={t("Weekly activity · days", "साप्ताहिक गतिविधि · दिन")}
          max={7}
          items={rows.map((d) => [d.date, d.days, d.days + " · " + duration(d.seconds || null)])}
        />
      </div>
      <p>
        {t("Stronger topics in this sample", "इस नमूने के बेहतर विषय")} ·{" "}
        {strong.map((a) => a.name).join(", ") || t("More evidence needed", "अधिक जानकारी चाहिए")}
      </p>
      <p>
        {t("Previous period", "पिछली अवधि")} · {s.period.previous.from} – {s.period.previous.to} ·{" "}
        {s.previous
          ? s.previous.days +
            " " +
            t("active days", "सक्रिय दिन") +
            " · " +
            duration(s.previous.seconds) +
            " · " +
            pct(s.previous.average) +
            " (n=" +
            s.previous.n +
            ") · " +
            s.previous.lessons +
            " " +
            t("lessons", "पाठ")
          : t("Insufficient records for comparison.", "तुलना के लिए रिकॉर्ड अपर्याप्त हैं।")}
      </p>
      {!compact && (
        <div className="grid min-w-0 gap-5 md:grid-cols-2 print:grid-cols-2">
          <Bars
            title={t("Assessment trend · latest dates", "मूल्यांकन रुझान · हाल की तारीखें")}
            items={m.daily
              .filter((d) => d.n)
              .slice(-10)
              .map((d) => [d.date, d.average, pct(d.average) + " · n=" + d.n])}
          />
          <Bars
            title={t("Score distribution", "अंक वितरण")}
            max={m.graded}
            items={s.distribution.map((v, i) => [
              ["0–49%", "50–74%", "75–89%", "90–100%"][i],
              v,
              String(v),
            ])}
          />
          <Bars
            title={t("Chapter progress", "अध्याय प्रगति")}
            items={s.byChapter.map((r) => [
              r.name,
              (r.done * 100) / r.total,
              r.done + "/" + r.total,
            ])}
          />
          <Bars
            title={t("Monthly activity · days", "मासिक गतिविधि · दिन")}
            max={31}
            items={s.monthly.map((r) => [
              r.date,
              r.days,
              r.days + " · " + duration(r.seconds || null),
            ])}
          />
          <Bars
            title={t("Recent daily activity · lessons", "हाल की दैनिक गतिविधि · पाठ")}
            max={Math.max(...m.daily.map((d) => d.lessons), 1)}
            items={m.daily
              .slice(-7)
              .map((d) => [d.date, d.lessons, d.lessons + " · " + duration(d.seconds || null)])}
          />
        </div>
      )}
    </>
  );
}
