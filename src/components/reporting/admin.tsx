"use client";
import { useState } from "react";
import { useLocale } from "next-intl";
import { Button } from "@/components/ui/button";
import { callBackend } from "@/lib/firebase/callable-transport";
import { useGuardedLoader } from "@/components/learning/use-learner";
import {
  panel,
  grid,
  heading,
  field,
  useCopy,
  Notice,
  Cards,
  Bars,
  pct,
  type Policy,
} from "./shared";
import { categoryLabels } from "./student";
type Stats = {
  policy: Policy;
  local: boolean;
  accounts: number;
  active: number;
  published: number;
  moderation: number;
  reports: number;
  notifications: number;
  mail: number;
  matchingProfiles:number;
  eligible: number;
  sampled: number;
  period: { from: string; to: string } | null;
  partial: boolean;
  learnersActive: number;
  participants: number;
  coverage: number;
  available: number;
  premium: number;
  premiumUse: number;
  seconds: number | null;
  days: number;
  lessons: number;
  attempts: number;
  submitted: number;
  graded: number;
  answers: number;
  accuracy: number | null;
  subjects: { name: string; done: number }[];
  jobs: { kind: string; state: string; tries: number; error: string | null; dueAt: number }[];
  previews: { kind: string; en: string; hi: string }[];
};
const admin = <T,>(data: object) => callBackend<object, T>("reportingAdmin", data);
export function Reporting() {
  const t = useCopy(),
    locale = useLocale();
  const [filters, apply] = useState<Record<string, string>>({ period: "week" }),
    [state, set] = useState("");
  const load = useGuardedLoader(() => {
    const { period, grade, subject, ...scope } = filters;
    return admin<Stats>({
      op: "summary",
      filter: { period, ...(subject ? { subject } : {}) },
      ...scope,
      ...(grade ? { grade: Number(grade) } : {}),
    });
  });
  const s = load.data;
  if (!s)
    return (
      <Notice
        retry={
          load.error
            ? () => {
                apply({ period: "week" });
                load.reload();
              }
            : undefined
        }
      />
    );
  const p = s.policy;
  async function act(data: object) {
    set("busy");
    try {
      await admin(data);
      set("ok");
      load.reload();
    } catch {
      set("error");
    }
  }
  const fields = [
    ["retention", t("Report days", "रिपोर्ट अवधि"), 7, 365],
    ["noticeDays", t("Notification days", "सूचना अवधि"), 7, 180],
    ["yearMonth", t("Academic start month", "सत्र आरंभ माह"), 1, 12],
  ] as const;
  return (
    <div className="space-y-5">
      <section className={panel}>
        <h1 className="text-2xl font-bold">{t("Learning analytics", "अध्ययन विश्लेषण")}</h1>
        <p>
          {s.local
            ? t("Emulator · synthetic records", "एमुलेटर · परीक्षण रिकॉर्ड")
            : t("Staging · provider and scheduler disabled", "स्टेजिंग · ईमेल और शेड्यूलर बंद")}
        </p>
        <h2 className={heading}>{t("Platform totals", "प्लेटफ़ॉर्म के कुल आँकड़े")}</h2>
        <Cards
          items={[
            [t("Accounts", "खाते"), s.accounts],
            [t("Active status", "सक्रिय स्थिति"), s.active],
            [t("Published records", "प्रकाशित रिकॉर्ड"), s.published],
            [t("Moderation cases", "समीक्षा मामले"), s.moderation],
            [t("Reports stored", "सहेजी रिपोर्ट"), s.reports],
            [t("Learning notices", "अध्ययन सूचनाएँ"), s.notifications],
            [t("Simulated emails", "सिमुलेटेड ईमेल"), s.mail],
          ]}
        />
      </section>
      <section className={panel}>
        <h2 className={heading}>{t("Learning sample", "अध्ययन नमूना")}</h2>
        <form
          className={grid}
          onSubmit={(e) => {
            e.preventDefault();
            const obj: Record<string, string> = {};
            new FormData(e.currentTarget).forEach((v, k) => {
              if (v) obj[k] = String(v);
            });
            apply(obj);
            load.reload();
          }}
        >
          <label>
            {t("Period", "अवधि")}
            <select className={field} name="period" defaultValue={filters.period}>
              {["today", "week", "month", "year"].map((k, i) => (
                <option key={k} value={k}>
                  {
                    [
                      t("Today", "आज"),
                      t("Last seven days", "पिछले सात दिन"),
                      t("Last 30 days", "पिछले 30 दिन"),
                      t("Academic year", "शैक्षणिक वर्ष"),
                    ][i]
                  }
                </option>
              ))}
            </select>
          </label>
          {["board", "grade", "stream", "subject"].map((k, i) => (
            <label key={k}>
              {
                [
                  t("Board code", "बोर्ड कोड"),
                  t("Class", "कक्षा"),
                  t("Stream code", "समूह कोड"),
                  t("Subject code", "विषय कोड"),
                ][i]
              }
              <input
                className={field}
                name={k}
                defaultValue={filters[k]}
                type={i === 1 ? "number" : "text"}
                min={1}
                max={12}
              />
            </label>
          ))}
          <label>
            {t("Account status", "खाते की स्थिति")}
            <select className={field} name="status" defaultValue={filters.status}>
              <option value="">{t("All", "सभी")}</option>
              <option value="active">{t("Active", "सक्रिय")}</option>
              <option value="suspended">{t("Suspended", "निलंबित")}</option>
            </select>
          </label>
          <Button type="submit">{t("Apply filters", "फ़िल्टर लगाएँ")}</Button>
        </form>
        <p className="text-sm">
          {t(
            "Up to 20 profiles, first three eligible active adults. Coverage and memberships are current. No activity estimate for missing records.",
            "अधिकतम 20 प्रोफ़ाइल, पहले तीन पात्र सक्रिय वयस्क। प्रगति और सदस्यता वर्तमान हैं।",
          )}
        </p>
        {s.period && (
          <p className="text-sm">
            {s.period.from} – {s.period.to} · Asia/Kolkata
          </p>
        )}
        {s.partial && (
          <p role="status">{t("Some sampled records are incomplete.", "नमूने में कुछ रिकॉर्ड अधूरे हैं।")}</p>
        )}
        <Cards
          items={[
            [t("All profiles in academic scope", "शैक्षणिक दायरे में सभी प्रोफ़ाइल"),s.matchingProfiles],
            [t("Matching accounts in sample", "नमूने में चुने हुए खाते"), s.eligible],
            [t("Learners with activity", "अध्ययन करने वाले"), s.learnersActive],
            [t("Assessment participants", "मूल्यांकन प्रतिभागी"), s.participants],
            [
              t("Current coverage", "वर्तमान प्रगति"),
              s.available ? s.coverage + "/" + s.available : "—",
            ],
            [t("Sample size", "नमूना"), s.sampled],
            [t("Learner days", "अध्ययन दिन"), s.days],
            [t("Recorded seconds", "दर्ज सेकंड"), s.seconds ?? "—"],
            [t("Lesson completions", "पूरे पाठ"), s.lessons],
            [t("Attempts", "प्रयास"), s.attempts],
            [t("Submitted", "जमा"), s.submitted],
            [t("Final scores", "अंतिम अंक"), s.graded],
            [t("Question accuracy", "उत्तर सटीकता") + " · n=" + s.answers, pct(s.accuracy)],
            [t("Active premium", "सक्रिय प्रीमियम"), s.premium],
            [t("Authorized premium resources used", "उपयोग किए प्रीमियम संसाधन"), s.premiumUse],
          ]}
        />
        <Bars
          title={t("Completed by subject", "विषयवार पूर्ण")}
          max={Math.max(...s.subjects.map((r) => r.done), 1)}
          items={s.subjects.map((r) => [r.name, r.done, String(r.done)])}
        />
      </section>
      <fieldset disabled={!s.local || state === "busy"} className={panel} id="management">
        <h2 className={heading}>{t("Report management", "रिपोर्ट प्रबंधन")}</h2>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void act({
              op: "settings",
              save: {
                reports: f.has("reports"),
                weekly: f.has("weekly"),
                monthly: f.has("monthly"),
                priority: f.getAll("priority"),
                categories: f.getAll("categories"),
                template: f.get("template"),
                ...Object.fromEntries(fields.map(([k]) => [k, Number(f.get(k))])),
              },
            });
          }}
        >
          <div className={grid}>
            {(["reports", "weekly", "monthly"] as const).map((k, i) => (
              <label key={k}>
                <input type="checkbox" name={k} defaultChecked={p[k]} />{" "}
                {
                  [
                    t("Reports enabled", "रिपोर्ट चालू"),
                    t("Weekly", "साप्ताहिक"),
                    t("Monthly", "मासिक"),
                  ][i]
                }
              </label>
            ))}
            {fields.map(([k, label, min, max]) => (
              <label key={k}>
                {label}
                <input
                  type="number"
                  name={k}
                  defaultValue={p[k]}
                  required
                  min={min}
                  max={max}
                  className={field}
                />
              </label>
            ))}
            <label>
              {t("Template", "प्रारूप")}
              <select name="template" className={field} defaultValue={p.template}>
                <option value="standard">{t("Standard", "सामान्य")}</option>
                <option value="compact">{t("Compact weekly", "संक्षिप्त साप्ताहिक")}</option>
              </select>
            </label>
          </div>
          <h3 className="font-bold">{t("Notification categories", "सूचना श्रेणियाँ")}</h3>
          <div className={grid}>
            {Object.entries(categoryLabels).map(([k, v]) => (
              <label key={k}>
                <input
                  type="checkbox"
                  name="categories"
                  value={k}
                  defaultChecked={p.categories.some((c) => c === k)}
                />{" "}
                {t(v[0], v[1])}
              </label>
            ))}
          </div>
          <details>
            <summary>
              {t("Recommendation priority · choose each once", "सुझाव प्राथमिकता · प्रत्येक एक बार चुनें")}
            </summary>
            <div className={grid}>
              {p.priority.map((k, i) => (
                <label key={i}>
                  {i + 1}
                  <select name="priority" defaultValue={k} className={field}>
                    {p.priority.map((key) => (
                      <option key={key}>{key}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </details>
          <Button type="submit">{t("Save policy", "नीति सहेजें")}</Button>
        </form>
        <details>
          <summary>{t("Synthetic report and message previews", "नमूना रिपोर्ट और संदेश")}</summary>
          <div className="space-y-3 rounded-xl bg-[#f5f0e6] p-4">
            <strong>
              {t(
                "Illustration only · Weekly report · Class 6",
                "केवल उदाहरण · साप्ताहिक रिपोर्ट · कक्षा 6",
              )}
            </strong>
            <Cards
              items={[
                [t("Example lessons", "उदाहरण पाठ"), 2],
                [t("Example study days", "उदाहरण दिन"), 3],
              ]}
            />
            {s.previews.map((v) => (
              <p key={v.kind} className="whitespace-pre-line text-sm">
                {v.kind} · {locale === "hi" ? v.hi : v.en}
              </p>
            ))}
          </div>
        </details>
      </fieldset>
      <section className={panel} id="operations">
        <h2 className={heading}>{t("Email and scheduling", "ईमेल और समय निर्धारण")}</h2>
        <p>
          {t(
            "External delivery disabled. No automatic scheduler. A manual run processes opted-in demo accounts only.",
            "बाहरी ईमेल और स्वचालित कार्य बंद हैं। केवल सहमत परीक्षण खातों पर मैनुअल कार्य।",
          )}
        </p>
        <Button
          disabled={!s.local || state === "busy"}
          onClick={() => {
            if (confirm(t("Run local jobs now?", "स्थानीय कार्य चलाएँ?")))
              void act({ op: "run", confirm: true });
          }}
        >
          {t("Run local jobs", "स्थानीय कार्य चलाएँ")}
        </Button>
        {!s.jobs.length && <p>{t("No job history.", "कार्य इतिहास नहीं है।")}</p>}
        {s.jobs.map((j, i) => (
          <p className="text-sm" key={i}>
            {j.kind} · {j.state} · {j.tries} · {new Date(j.dueAt).toLocaleString()} {j.error}
          </p>
        ))}
      </section>
      <fieldset disabled={!s.local || state === "busy"} className={panel}>
        <h2 className={heading}>{t("Local announcement", "स्थानीय घोषणा")}</h2>
        <form
          className={grid}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            if (
              confirm(
                t("Confirm demo audience", "परीक्षण समूह की पुष्टि करें") +
                  " · " +
                  f.get("board") +
                  " / " +
                  f.get("grade") +
                  " · " +
                  f.get("en"),
              )
            )
              void act({
                op: "announce",
                ...Object.fromEntries(f),
                grade: Number(f.get("grade")),
                requestId: crypto.randomUUID(),
                confirm: true,
              });
          }}
        >
          <label>
            {t("Board", "बोर्ड")}
            <input required className={field} name="board" />
          </label>
          <label>
            {t("Class", "कक्षा")}
            <input required type="number" min="1" max="12" className={field} name="grade" />
          </label>
          {["en", "hi"].map((k) => (
            <label key={k}>
              {k === "en" ? "English" : "हिन्दी"}
              <textarea className={field} required minLength={4} maxLength={240} name={k} />
            </label>
          ))}
          <Button type="submit">{t("Review audience", "समूह देखें")}</Button>
        </form>
      </fieldset>
      <p role="status" className="sticky bottom-2 rounded-xl bg-white px-4 py-2 font-bold">
        {state === "error"
          ? t("Check the settings and try again.", "सेटिंग जाँचें और फिर कोशिश करें।")
          : state === "ok"
            ? t("Updated", "अपडेट हुआ")
            : state === "busy"
              ? t("Working…", "कृपया प्रतीक्षा करें…")
              : ""}
      </p>
    </div>
  );
}
