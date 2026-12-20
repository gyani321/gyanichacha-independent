"use client";
import { StudentBilling } from "@/components/learning/billing";
import { Suspense, useState } from "react";
import { useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  useGuardedLoader,
  useLearnerId,
  withLearnerQuery,
} from "@/components/learning/use-learner";
import { callBackend } from "@/lib/firebase/callable-transport";
import { Button } from "@/components/ui/button";

type Summary = {
  status: string;
  expiresAt: string | null;
  balance: number;
  plans: {
    id: string;
    name: string;
    descriptionEn: string;
    descriptionHi: string;
    capabilitiesEn: string;
    capabilitiesHi: string;
  }[];
  rows: {
    id: string;
    title: string;
    titleHi: string | null;
    rewardId: string;
    version: number;
    locked: boolean;
    bonus: boolean;
    assessment: boolean;
    policy: { premium: boolean; coins: number | null; badgeId: string | null };
  }[];
  grants: { rewardId: string; spent: number; revoked: boolean; expiresAt: string | null }[];
};
const requirements: Record<string, [string, string]> = {
  "first-lesson": ["Complete one learning resource", "एक पाठ या संसाधन पूरा करें"],
  "first-quiz": ["Submit an assessment", "एक मूल्यांकन जमा करें"],
  "perfect-score": ["Earn full marks on an objective assessment", "वस्तुनिष्ठ मूल्यांकन में पूरे अंक पाएँ"],
  "chapter-champion": ["Complete a chapter", "एक अध्याय पूरा करें"],
  "subject-explorer": ["Complete learning in three subjects", "तीन विषयों में सीखें"],
  "consistent-learner": ["Learn on seven different days", "सात अलग दिनों में सीखें"],
  "seven-day-goal": ["Learn for seven consecutive days", "लगातार सात दिन सीखें"],
  "book-explorer": ["Bookmark five lessons", "पाँच पाठ बुकमार्क करें"],
};
const card = "rounded-2xl border border-border bg-surface p-5 space-y-2";
const heading = "font-display text-xl font-bold text-ink";
function Membership() {
  const hi = useLocale() === "hi";
  const tr = (en: string, hindi: string) => (hi ? hindi : en);
  const learnerId = useLearnerId();
  const { data, loading, reload } = useGuardedLoader((id) =>
    callBackend<object, Summary>("getMembership", id ? { learnerId: id } : {}),
  );
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  if (loading) return <p role="status">{tr("Loading membership…", "सदस्यता लोड हो रही है…")}</p>;
  if (!data)
    return (
      <Button onClick={reload}>
        {tr("Membership unavailable. Retry", "सदस्यता उपलब्ध नहीं है। पुनः प्रयास करें")}
      </Button>
    );
  async function unlock(row: Summary["rows"][number]) {
    setBusy(true);
    try {
      await callBackend("redeemReward", {
        rewardId: row.rewardId,
        version: row.version,
        ...(learnerId ? { learnerId } : {}),
      });
      setNotice(tr("Resource unlocked.", "सामग्री खुल गई।"));
      reload();
    } catch {
      setNotice(
        tr(
          "Could not unlock. Refresh to check access and balance.",
          "सामग्री नहीं खुली। पहुँच और शेष अंक फिर जाँचें।",
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  const active = data.status === "active";
  const statusHi: Record<string, string> = {
    inactive: "निष्क्रिय",
    expired: "समाप्त",
    cancelled: "रद्द",
    revoked: "वापस ली गई",
    active: "सक्रिय",
  };
  return (
    <div className="mx-auto max-w-4xl space-y-6 text-ink [overflow-wrap:anywhere]">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-brand-strong p-6 text-white">
        <div>
          <p className="text-sm font-semibold">{tr("My membership", "मेरी सदस्यता")}</p>
          <h1 className="font-display text-3xl font-bold">
            {active ? tr("Premium", "प्रीमियम") : tr("Free", "निःशुल्क")}
          </h1>
          {data.status !== "inactive" && (
            <p>
              {tr("Premium", "प्रीमियम")} · {hi ? statusHi[data.status] : data.status}{" "}
              {data.expiresAt &&
                " · " +
                  tr("Expiry", "समाप्ति") +
                  " " +
                  new Date(data.expiresAt).toLocaleDateString(hi ? "hi-IN" : "en-IN")}
            </p>
          )}
        </div>
        <div className="rounded-xl bg-white/10 px-5 py-3">
          <strong className="block text-2xl">{data.balance}</strong>GyaniCoins
        </div>
      </header>
      {!learnerId && (
        <details className="rounded-xl border border-border bg-surface p-4">
          <summary className="cursor-pointer font-semibold text-brand-strong">
            {tr("Billing & order history", "बिलिंग और ऑर्डर इतिहास")}
          </summary>
          <div className="mt-4">
            <StudentBilling />
          </div>
        </details>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {data.plans.map((p) => (
          <article key={p.id} className={card}>
            <h2 className={heading}>
              {hi && p.name === "Free" ? "निःशुल्क" : hi && p.name === "Premium" ? "प्रीमियम" : p.name}
            </h2>
            <p>{hi ? p.descriptionHi : p.descriptionEn}</p>
            <p className="text-sm text-ink-soft">{hi ? p.capabilitiesHi : p.capabilitiesEn}</p>
          </article>
        ))}
        <div className="rounded-2xl bg-brand-soft p-5">
          <h2 className={heading}>{tr("Learning points", "सीखने के अंक")}</h2>
          <p className="mt-2">
            {tr(
              "GyaniCoins cannot be transferred or exchanged for cash. Payments are unavailable.",
              "GyaniCoins भेजे या नकद में बदले नहीं जा सकते। भुगतान उपलब्ध नहीं है।",
            )}
          </p>
        </div>
      </div>
      <section className="space-y-3">
        <h2 className={heading}>{tr("Resource access", "सामग्री की पहुँच")}</h2>
        <p role="status">{notice}</p>
        {!data.rows.length && (
          <p>{tr("No extra resources in your curriculum yet.", "अभी कोई अतिरिक्त सामग्री नहीं है।")}</p>
        )}
        {data.rows.map((row) => {
          const p = row.policy;
          const methods = [
            p.premium && tr("Premium (planned)", "प्रीमियम (योजनाबद्ध)"),
            p.badgeId && requirements[p.badgeId]?.[hi ? 1 : 0],
            p.coins && p.coins + " GyaniCoins",
          ].filter(Boolean);
          return (
            <article
              key={row.rewardId}
              className={card + " flex flex-wrap items-center justify-between gap-3"}
            >
              <div>
                <p className="text-sm font-semibold text-brand-strong">
                  {row.locked ? tr("Locked", "बंद") : tr("Available", "उपलब्ध")}
                </p>
                <h3 className="font-semibold">{(hi && row.titleHi) || row.title}</h3>
                {row.locked && <p className="text-sm">{methods.join(tr(" or ", " या "))}</p>}
              </div>
              {row.bonus ? (
                <Link className="underline" href={withLearnerQuery("/assessments", learnerId)}>
                  {tr("Requires bonus practice reward", "बोनस अभ्यास पुरस्कार आवश्यक है")}
                </Link>
              ) : row.locked ? (
                p.coins && (
                  <Button disabled={busy || data.balance < p.coins} onClick={() => unlock(row)}>
                    {tr("Use", "इस्तेमाल करें")} {p.coins} GyaniCoins
                  </Button>
                )
              ) : (
                <Link
                  className="font-semibold text-brand underline"
                  href={withLearnerQuery(
                    (row.assessment ? "/assessments/" : "/learn/") + encodeURIComponent(row.id),
                    learnerId,
                  )}
                >
                  {tr("Open", "खोलें")}
                </Link>
              )}
            </article>
          );
        })}
      </section>
      <section className={card}>
        <h2 className={heading}>{tr("My rewards", "मेरे पुरस्कार")}</h2>
        {!data.grants.length && (
          <p>{tr("No rewards redeemed yet.", "अभी कोई पुरस्कार नहीं लिया गया।")}</p>
        )}
        {data.grants.map((g) => (
          <p key={g.rewardId}>
            {(hi && data.rows.find((r) => r.rewardId === g.rewardId)?.titleHi) ||
              data.rows.find((r) => r.rewardId === g.rewardId)?.title ||
              g.rewardId}{" "}
            · {g.spent} GyaniCoins{" "}
            {g.revoked ? tr("Revoked", "वापस लिया गया") : g.expiresAt?.slice(0, 10)}
          </p>
        ))}
      </section>
    </div>
  );
}
export default function Page() {
  return (
    <Suspense>
      <Membership />
    </Suspense>
  );
}
