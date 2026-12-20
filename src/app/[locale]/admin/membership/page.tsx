"use client";
import { AdminBilling } from "@/components/learning/billing";
import { useState, Suspense } from "react";
import { useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { callBackend } from "@/lib/firebase/callable-transport";
import { useGuardedLoader } from "@/components/learning/use-learner";

type Plan = {
  id: string;
  version: number;
  status: string;
  interval: string | null;
  priceMinor: number | null;
  currency: string | null;
  curriculumId: string | null;
  name: string;
  descriptionEn: string;
  descriptionHi: string;
  capabilitiesEn: string;
  capabilitiesHi: string;
};
type Row = {
  id: string;
  kind: string;
  type: string;
  key: string;
  title: string;
  status: string;
  version: number;
  curriculumId: string;
  bonusOnly: boolean;
  policy: { premium: boolean; coins: number | null; badgeId: string | null };
};
type Admin = {
  plans: Plan[];
  rows: Row[];
  badges: { id: string; criteria: string }[];
  memberships: { profileId: string; status: string; expiresAt: string | null }[];
  grants: {
    profileId: string;
    rewardId: string;
    spent: number;
    createdAt: string;
    revoked: boolean;
  }[];
  changes: { key: string; actor: string; at: string; value: object }[];
};
const panel = "space-y-4 rounded-xl border border-border bg-surface p-5";
const field =
  "block w-full min-w-0 rounded-lg border border-border-strong bg-surface p-2 text-sm text-ink focus-visible:outline-brand";
function Workspace() {
  const hi = useLocale() === "hi";
  const t = (a: string, b: string) => (hi ? b : a);
  const [tab, setTab] = useState(0);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const { data, loading, reload } = useGuardedLoader(() =>
    callBackend<object, Admin>("membershipAdmin", search ? { id: search } : {}),
  );
  async function save(payload: object) {
    setBusy(true);
    try {
      await callBackend("configureMembership", payload);
      setMessage(t("Saved and logged.", "सहेजा और दर्ज किया गया।"));
      reload();
    } catch {
      setMessage(
        t(
          "Could not save. Check fields and reload before retrying.",
          "सहेज नहीं सके। जानकारी जाँचें और फिर लोड करें।",
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  const tabs = [
    t("Plans", "योजनाएँ"),
    t("Resource access", "सामग्री की पहुँच"),
    t("Memberships & rewards", "सदस्यता और पुरस्कार"),
    t("Change history", "बदलाव का इतिहास"),
    t("Billing", "बिलिंग"),
  ];
  const empty = t("No records yet.", "कोई रिकॉर्ड नहीं।");
  return (
    <div className="mx-auto max-w-5xl space-y-5 text-sm text-ink [overflow-wrap:anywhere]">
      <header>
        <h1 className="font-display text-2xl font-bold">
          {t("Membership & access", "सदस्यता और पहुँच")}
        </h1>
        <p className="mt-2 text-ink-soft">
          {t(
            "Super Admin · Payment processing is not configured. Plan changes never activate subscriptions.",
            "सुपर एडमिन · भुगतान की व्यवस्था उपलब्ध नहीं है। योजना बदलने से सदस्यता चालू नहीं होती।",
          )}
        </p>
      </header>
      <div className="flex flex-wrap gap-2">
        {tabs.map((v, i) => (
          <Button
            key={v}
            size="sm"
            variant={tab === i ? "primary" : "secondary"}
            aria-pressed={tab === i}
            onClick={() => {
              setTab(i);
              setMessage("");
            }}
          >
            {v}
          </Button>
        ))}
      </div>
      <p role="status">{message}</p>
      {loading ? (
        <p>{t("Loading…", "लोड हो रहा है…")}</p>
      ) : !data ? (
        <Button onClick={reload}>
          {t("Access unavailable. Retry", "पहुँच उपलब्ध नहीं। पुनः प्रयास करें")}
        </Button>
      ) : (
        <>
          {tab === 4 && <AdminBilling />}
          {tab === 0 &&
            data.plans.map((p) => (
              <form
                key={p.id + p.version}
                className={panel}
                onSubmit={(e) => {
                  e.preventDefault();
                  const values = Object.fromEntries(new FormData(e.currentTarget));
                  void save({
                    kind: "plan",
                    plan: {
                      ...p,
                      ...values,
                      interval: values.interval || null,
                      priceMinor: Number(values.priceMinor) || null,
                      currency: values.currency || null,
                      curriculumId: values.curriculumId || null,
                    },
                  });
                }}
              >
                <h2 className="font-display text-lg font-bold text-brand-strong">
                  {p.name} · {p.status} · v{p.version}
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {(
                    [
                      "name",
                      "descriptionEn",
                      "descriptionHi",
                      "capabilitiesEn",
                      "capabilitiesHi",
                    ] as const
                  ).map((k, i) => (
                    <label key={k}>
                      {
                        [
                          t("Plan name", "नाम"),
                          t("Description · English", "विवरण · अंग्रेज़ी"),
                          t("Description · Hindi", "विवरण · हिंदी"),
                          t("Includes · English", "सुविधाएँ · अंग्रेज़ी"),
                          t("Includes · Hindi", "सुविधाएँ · हिंदी"),
                        ][i]
                      }
                      <input
                        className={field}
                        name={k}
                        required
                        maxLength={160}
                        defaultValue={p[k]}
                      />
                    </label>
                  ))}
                  {p.id === "premium" && (
                    <>
                      <label>
                        {t("Plan status", "योजना की स्थिति")}
                        <select className={field} name="status" defaultValue={p.status}>
                          {["draft", "active", "inactive"].map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        {t("Curriculum ID · blank for all", "पाठ्यक्रम आईडी · सभी के लिए खाली रखें")}
                        <input
                          className={field}
                          name="curriculumId"
                          defaultValue={p.curriculumId ?? ""}
                        />
                      </label>
                      <label>
                        {t(
                          "Reference interval · set checkout prices in Billing",
                          "संदर्भ अवधि · मूल्य बिलिंग में तय करें",
                        )}
                        <select className={field} name="interval" defaultValue={p.interval ?? ""}>
                          <option value="">—</option>
                          {["monthly", "quarterly", "annual"].map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        {t("Optional price in minor units", "वैकल्पिक मूल्य · लघुतम इकाई")}
                        <input
                          className={field}
                          name="priceMinor"
                          type="number"
                          min="1"
                          defaultValue={p.priceMinor ?? ""}
                        />
                      </label>
                      <label>
                        {t("Currency code", "मुद्रा कोड")}
                        <input
                          name="currency"
                          pattern="[A-Z]{3}"
                          className={field}
                          defaultValue={p.currency ?? ""}
                        />
                      </label>
                    </>
                  )}
                </div>
                <Button disabled={busy} type="submit">
                  {t("Save plan revision", "योजना सहेजें")}
                </Button>
              </form>
            ))}
          {tab === 1 && (
            <>
              <p>
                {t(
                  "One policy covers every revision, including the live version. Leave all methods empty for free access. Any selected method unlocks the item. Existing rewards remain valid.",
                  "नीति सभी संस्करणों पर तुरंत लागू होती है। निःशुल्क पहुँच के लिए सभी विकल्प खाली रखें। कोई भी चुना तरीका पर्याप्त है। पुराने पुरस्कार मान्य रहेंगे।",
                )}
              </p>
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  setSearch(String(new FormData(e.currentTarget).get("id")).trim());
                  reload();
                }}
              >
                <input
                  name="id"
                  className={field}
                  aria-label="ID"
                  defaultValue={search}
                  placeholder={t("Content or assessment ID", "सामग्री या मूल्यांकन आईडी")}
                />
                <Button className="shrink-0" type="submit">
                  {t("Find", "खोजें")}
                </Button>
              </form>
              {!data.rows.length && empty}
              {data.rows.map((r) => (
                <details key={r.key + r.version} className={panel}>
                  <summary className="cursor-pointer font-semibold">
                    {r.title} · {r.type} · {r.status} ·{" "}
                    {[
                      r.policy.premium && "Premium",
                      r.policy.coins && r.policy.coins + " GyaniCoins",
                      r.policy.badgeId,
                    ]
                      .filter(Boolean)
                      .join(" / ") || t("Free", "निःशुल्क")}
                  </summary>
                  <form
                    className="space-y-4"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      void save({
                        kind: r.kind,
                        id: r.id,
                        version: r.version,
                        policy: {
                          premium: f.has("premium"),
                          coins: Number(f.get("coins")) || null,
                          badgeId: f.get("badgeId") || null,
                        },
                      });
                    }}
                  >
                    <p>
                      {r.curriculumId} · {r.key}{" "}
                      {r.bonusOnly &&
                        t("Requires bonus practice reward as well", "बोनस अभ्यास पुरस्कार भी आवश्यक है")}
                    </p>
                    <label>
                      <input name="premium" type="checkbox" defaultChecked={r.policy.premium} />{" "}
                      Premium
                    </label>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label>
                        GyaniCoins
                        <input
                          name="coins"
                          className={field}
                          type="number"
                          min="1"
                          max="1000000"
                          defaultValue={r.policy.coins ?? ""}
                        />
                      </label>
                      <label className="min-w-0">
                        {t("Achievement", "उपलब्धि")}
                        <select
                          className={field}
                          name="badgeId"
                          defaultValue={r.policy.badgeId ?? ""}
                        >
                          <option value="">—</option>
                          {data.badges.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.criteria}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <Button type="submit" disabled={busy}>
                      {t("Apply access policy", "नीति लागू करें")}
                    </Button>
                  </form>
                </details>
              ))}
            </>
          )}
          {tab === 2 && (
            <>
              <section className={panel}>
                <h2 className="font-bold">{t("Subscription status", "सदस्यता स्थिति")}</h2>
                {!data.memberships.length && empty}
                {data.memberships.map((m) => (
                  <p key={m.profileId}>
                    {m.profileId} · {m.status} · {m.expiresAt}
                  </p>
                ))}
              </section>
              <section className={panel}>
                <h2 className="font-bold">{t("Entitlement history", "पुरस्कार इतिहास")}</h2>
                {!data.grants.length && empty}
                {data.grants.map((g) => (
                  <p key={g.profileId + g.rewardId}>
                    {g.createdAt} · {g.profileId} · {g.rewardId} · {g.spent} GyaniCoins{" "}
                    {g.revoked && t("Revoked", "वापस लिया गया")}
                  </p>
                ))}
              </section>
            </>
          )}
          {tab === 3 && (
            <section className={panel}>
              <Link className="font-semibold text-brand underline" href="/admin/audit-logs">
                {t("Audit logs", "गतिविधि लॉग")}
              </Link>
              {!data.changes.length && <p>{empty}</p>}
              {data.changes.map((c) => (
                <details key={c.key + c.at}>
                  <summary className="cursor-pointer">
                    {c.key} · {c.at} · {c.actor}
                  </summary>
                  <pre className="whitespace-pre-wrap">{JSON.stringify(c.value, null, 2)}</pre>
                </details>
              ))}
            </section>
          )}
        </>
      )}
    </div>
  );
}
export default function Page() {
  return (
    <Suspense>
      <Workspace />
    </Suspense>
  );
}
