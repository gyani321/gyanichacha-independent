"use client";
import { useState } from "react";
import { useLocale } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { callBackend } from "@/lib/firebase/callable-transport";
import {
  useGuardedLoader,
  useLearnerId,
  withLearnerQuery,
} from "@/components/learning/use-learner";
import { getThemeIdForGrade, LEARNING_THEMES } from "@/themes";
import {
  panel,
  grid,
  heading,
  field,
  useCopy,
  insights,
  Notice,
  Metrics,
  Bars,
  type View,
  type Policy,
  type Prefs,
} from "./shared";

function useView(f: object) {
  const locale = useLocale();
  return useGuardedLoader((learnerId) =>
    insights<View>({ op: "view", locale, filter: f, ...(learnerId ? { learnerId } : {}) }),
  );
}
export function Overview({
  subjects,
}: {
  subjects: readonly { completedRequired: number; totalRequired: number }[];
}) {
  const t = useCopy(),
    learner = useLearnerId();
  const completed = subjects.reduce((n, row) => n + row.completedRequired, 0);
  const total = subjects.reduce((n, row) => n + row.totalRequired, 0);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#e4e8d9] p-4 text-sm text-[#193629]">
      <strong>
        {t("Required learning completed", "आवश्यक अध्ययन पूरा")} ·{" "}
        {total
          ? completed + " / " + total + " (" + Math.round((completed * 100) / total) + "%)"
          : "—"}
      </strong>
      <Link className="font-bold underline" href={withLearnerQuery("/performance", learner)}>
        {t("View performance", "प्रदर्शन देखें")}
      </Link>
      <Link className="font-bold underline" href={withLearnerQuery("/reports", learner)}>
        {t("Progress reports", "प्रगति रिपोर्ट")}
      </Link>
    </div>
  );
}
export function Performance() {
  const t = useCopy(),
    [f, apply] = useState<Record<string, string>>({ period: "week" }),
    load = useView(f),
    s = load.data;
  const [period, setPeriod] = useState("week"),
    [expand, more] = useState(false);
  if (!s)
    return (
      <Notice
        retry={
          load.error
            ? () => {
                apply({ period: "week" });
                setPeriod("week");
                load.reload();
              }
            : undefined
        }
      />
    );
  const young = s.context.grade <= 5;
  return (
    <div
      className={
        "space-y-5 " +
        LEARNING_THEMES[getThemeIdForGrade(s.context.grade)].presentation.paletteClass
      }
    >
      <section className={panel}>
        <h1 className="text-2xl font-bold">
          {young ? t("My progress", "मेरी प्रगति") : t("Learning performance", "अध्ययन प्रदर्शन")}
        </h1>
        <form
          className={grid}
          onSubmit={(e) => {
            e.preventDefault();
            const values: Record<string, string> = {};
            new FormData(e.currentTarget).forEach((v, k) => {
              if (v) values[k] = String(v);
            });
            apply(values);
            load.reload();
          }}
        >
          <label>
            {t("Period", "अवधि")}
            <select
              className={field}
              name="period"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            >
              {Object.entries({
                today: t("Today", "आज"),
                week: t("Last seven days", "पिछले सात दिन"),
                month: t("Last 30 days", "पिछले 30 दिन"),
                year: t("Academic year", "शैक्षणिक वर्ष"),
                custom: t("Custom dates", "चुनी तारीखें"),
              }).map(([key, text]) => (
                <option key={key} value={key}>
                  {text}
                </option>
              ))}
            </select>
          </label>
          {period === "custom" &&
            ["from", "to"].map((k, i) => (
              <label key={k}>
                {i ? t("To", "तक") : t("From", "से")}
                <input type="date" required className={field} name={k} defaultValue={f[k]} />
              </label>
            ))}
          {(["subjects", "chapters", "topics"] as const).map((k, i) => (
            <label className="min-w-0" key={k}>
              {[t("Subject", "विषय"), t("Chapter", "अध्याय"), t("Topic", "विषयवस्तु")][i]}
              <select className={field} name={k.slice(0, -1)} defaultValue={f[k.slice(0, -1)]}>
                <option value="">{t("All", "सभी")}</option>
                {s.menu[k].map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <Button className="self-end" type="submit">
            {t("Apply filters", "फ़िल्टर लगाएँ")}
          </Button>
        </form>
      </section>
      <section className={panel}>
        <Metrics s={s} compact={young && !expand} />
        {young && (
          <Button variant="secondary" onClick={() => more(!expand)}>
            {expand ? t("Show less", "कम देखें") : t("More detail", "विस्तार से देखें")}
          </Button>
        )}
      </section>
    </div>
  );
}
export const categoryLabels = {
  materials: ["New lessons", "नए पाठ"],
  assessments: ["Assessments", "मूल्यांकन"],
  rewards: ["Achievements", "उपलब्धियाँ"],
  reports: ["Reports", "रिपोर्ट"],
  membership: ["Membership", "सदस्यता"],
  reminders: ["Reminders", "अनुस्मारक"],
  announcements: ["Announcements", "घोषणाएँ"],
};
export function Goals() {
  const t = useCopy(),
    locale = useLocale();
  const load = useGuardedLoader((learnerId) =>
    insights<{ prefs: Prefs; policy: Policy; local: boolean; recipient: boolean }>({
      op: "preferences",
      ...(learnerId ? { learnerId } : {}),
    }),
  );
  const view = useView({ period: "week" }),
    learnerId = useLearnerId();
  const [status, set] = useState("");
  if (!load.data || !view.data)
    return (
      <Notice
        retry={
          load.error || view.error
            ? () => {
                load.reload();
                view.reload();
              }
            : undefined
        }
      />
    );
  const { prefs: p, local, recipient } = load.data;
  const goals = view.data.goals;
  const targets = [
    ["minutes", t("Daily minutes", "दैनिक मिनट"), 180],
    ["lessons", t("Weekly lessons", "साप्ताहिक पाठ"), 50],
    ["practice", t("Weekly submissions", "साप्ताहिक प्रयास"), 50],
  ] as const;
  return (
    <form
      className="space-y-5"
      onSubmit={async (e) => {
        e.preventDefault();
        set("busy");
        const f = new FormData(e.currentTarget);
        const save = {
          ...Object.fromEntries(f),
          locale,
          categories: f.getAll("categories"),
          email: f.has("email"),
          weekly: f.has("weekly"),
          monthly: f.has("monthly"),
          assessment: f.has("assessment"),
          ...Object.fromEntries(targets.map(([k]) => [k, Number(f.get(k))])),
        };
        try {
          await insights({ op: "preferences", save, ...(learnerId ? { learnerId } : {}) });
          set("saved");
          load.reload();
          view.reload();
        } catch {
          set("error");
        }
      }}
    >
      <section className={panel}>
        <h1 className={heading}>{t("Learning goals", "अध्ययन लक्ष्य")}</h1>
        <p>
          {t(
            "Choose your own pace. Set any target to zero to turn it off.",
            "अपनी गति चुनें। लक्ष्य बंद करने के लिए शून्य रखें।",
          )}
        </p>
        <div className={grid}>
          {targets.map(([k, label, max]) => (
            <label key={k}>
              {label}
              <input
                className={field}
                name={k}
                defaultValue={p[k]}
                type="number"
                required
                min={0}
                max={max}
              />
            </label>
          ))}
        </div>
        {targets.some(([k]) => p[k]) && (
          <Bars
            title={t("Your progress", "आपकी प्रगति")}
            items={targets
              .filter(([k]) => p[k])
              .map(([k, label]) => [label, (100 * goals[k]) / p[k], goals[k] + " / " + p[k]])}
          />
        )}
      </section>
      <section className={panel}>
        <h2 className={heading}>{t("Study reminders", "अध्ययन अनुस्मारक")}</h2>
        <div className={grid}>
          <label>
            {t("Frequency", "आवृत्ति")}
            <select className={field} name="reminders" defaultValue={p.reminders}>
              <option value="off">{t("Off", "बंद")}</option>
              <option value="daily">{t("Daily", "प्रतिदिन")}</option>
              <option value="weekly">{t("Mondays", "सोमवार")}</option>
            </select>
          </label>
          <label>
            {t("Time zone", "समय क्षेत्र")}
            <input className={field} name="zone" required defaultValue={p.zone} />
          </label>
          {(["at", "quietStart", "quietEnd"] as const).map((k, i) => (
            <label key={k}>
              {
                [
                  t("Preferred time", "पसंदीदा समय"),
                  t("Quiet from", "शांत समय शुरू"),
                  t("Quiet until", "शांत समय समाप्त"),
                ][i]
              }
              <input required type="time" name={k} defaultValue={p[k]} className={field} />
            </label>
          ))}
        </div>
        <label>
          <input type="checkbox" name="assessment" defaultChecked={p.assessment} />{" "}
          {t("Include assessment reminders", "मूल्यांकन अनुस्मारक शामिल करें")}
        </label>
      </section>
      <section className={panel} id="preferences">
        <h2 className={heading}>{t("Notification preferences", "सूचना प्राथमिकताएँ")}</h2>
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
        <h3 className="font-bold">{t("Report delivery", "रिपोर्ट वितरण")}</h3>
        <p>
          {recipient
            ? t(
                "Verified guardian available for private links",
                "निजी लिंक के लिए सत्यापित अभिभावक उपलब्ध",
              )
            : t("Private account only", "केवल निजी खाता")}
        </p>
        <div className={grid}>
          {(["weekly", "monthly", "email"] as const).map((k, i) => (
            <label key={k}>
              <input type="checkbox" name={k} defaultChecked={p[k]} />{" "}
              {
                [
                  t("Weekly report", "साप्ताहिक रिपोर्ट"),
                  t("Monthly report", "मासिक रिपोर्ट"),
                  t("Email simulation", "ईमेल सिमुलेशन"),
                ][i]
              }
            </label>
          ))}
        </div>
        <p className="text-sm text-muted">
          {local
            ? t("Local simulation only. No email is sent.", "केवल स्थानीय सिमुलेशन। ईमेल नहीं भेजा जाता।")
            : t(
                "Scheduled delivery and email are unavailable.",
                "निर्धारित वितरण और ईमेल उपलब्ध नहीं हैं।",
              )}
        </p>
        <Button disabled={status === "busy"} type="submit">
          {t("Save preferences", "प्राथमिकताएँ सहेजें")}
        </Button>{" "}
        <span role="status">
          {status === "saved"
            ? t("Saved", "सहेजा")
            : status === "error"
              ? t("Check your time zone and try again.", "समय क्षेत्र जाँचें और फिर कोशिश करें।")
              : ""}
        </span>
      </section>
    </form>
  );
}
type Item = { type: string; title: string; read: boolean; stamp: number; key: string };
type Page = { items: Item[]; more: boolean; unread: number };
const inbox = <T,>(v: object) => callBackend<object, T>("learningInbox", v);
export function Inbox() {
  const t = useCopy(),
    router = useRouter(),
    [category, setCategory] = useState(""),
    [page, move] = useState(0);
  const load = useGuardedLoader(() =>
    inbox<Page>({ action: "list", page, ...(category ? { category } : {}) }),
  );
  const [busy, setBusy] = useState(false),
    [failed, error] = useState(false);
  if (!load.data) return <Notice retry={load.error ? load.reload : undefined} />;
  const labels: Record<string, string> = {
    material: t("New learning material", "नई अध्ययन सामग्री"),
    available: t("Assessment available", "मूल्यांकन उपलब्ध"),
    pending: t("Awaiting teacher review", "शिक्षक की जाँच बाकी है"),
    result: t("Assessment result ready", "मूल्यांकन परिणाम तैयार"),
    submitted: t("Assessment submitted", "मूल्यांकन जमा हुआ"),
    achievement: t("Achievement unlocked", "उपलब्धि मिली"),
    weekly: t("Weekly report ready", "साप्ताहिक रिपोर्ट तैयार"),
    monthly: t("Monthly report ready", "मासिक रिपोर्ट तैयार"),
    custom: t("Progress report ready", "प्रगति रिपोर्ट तैयार"),
    active: t("Membership active", "सदस्यता सक्रिय"),
    cancelled: t("Membership cancelled", "सदस्यता रद्द"),
    expired: t("Membership expired", "सदस्यता समाप्त"),
    study: t("Your study reminder", "अध्ययन अनुस्मारक"),
    assessment: t("Assessment reminder", "मूल्यांकन अनुस्मारक"),
    announcement: t("Announcement", "घोषणा"),
  };
  async function act(action: string, key?: string) {
    setBusy(true);
    error(false);
    try {
      const value = await inbox<{ href?: string }>({ action, ...(key ? { key } : {}) });
      if (value.href) router.push(value.href);
      else load.reload();
    } catch {
      error(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <fieldset disabled={busy} className={panel}>
      <h1 className={heading}>
        {t("Notifications", "सूचनाएँ")} · {load.data.unread} {t("unread", "अपठित")}
      </h1>
      <div className="flex flex-wrap items-end gap-3">
        <label>
          {t("Category", "श्रेणी")}
          <select
            className={field}
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              move(0);
              load.reload();
            }}
          >
            <option value="">{t("All", "सभी")}</option>
            {Object.entries(categoryLabels).map(([k, v]) => (
              <option key={k} value={k}>
                {t(v[0], v[1])}
              </option>
            ))}
          </select>
        </label>
        <Button variant="secondary" onClick={() => void act("all")}>
          {t("Mark all as read", "सभी को पढ़ा हुआ मानें")}
        </Button>
        <Link href="/goals#preferences" className="underline">
          {t("Preferences", "प्राथमिकताएँ")}
        </Link>
      </div>
      {failed && <Notice retry={load.reload} />}
      {!load.data.items.length && <p>{t("No notifications here.", "यहाँ कोई सूचना नहीं है।")}</p>}
      {load.data.items.map((r) => (
        <article
          key={r.key}
          className={"rounded-xl border border-border p-4 " + (r.read ? "" : "bg-[#eef2e8]")}
        >
          <h2 className="font-bold">
            {labels[r.type]} {r.title && "· " + r.title}
          </h2>
          <p className="my-2 text-sm">
            {new Date(r.stamp).toLocaleString()} ·{" "}
            {r.read ? t("Read", "पढ़ी") : t("Unread", "अपठित")}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => void act("open", r.key)}>
              {t("Open", "खोलें")}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void act(r.read ? "unread" : "read", r.key)}
            >
              {r.read ? t("Mark unread", "अपठित करें") : t("Mark read", "पढ़ा हुआ मानें")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => void act("dismiss", r.key)}>
              {t("Dismiss", "हटाएँ")}
            </Button>
          </div>
        </article>
      ))}
      {page > 0 && (
        <Button
          onClick={() => {
            move(page - 1);
            load.reload();
          }}
        >
          {t("Previous", "पिछला")}
        </Button>
      )}{" "}
      {load.data.more && (
        <Button
          onClick={() => {
            move(page + 1);
            load.reload();
          }}
        >
          {t("Next", "अगला")}
        </Button>
      )}
    </fieldset>
  );
}
