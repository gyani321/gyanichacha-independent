"use client";
import { useState } from "react";
import { useLocale } from "next-intl";
import { callBackend } from "@/lib/firebase/callable-transport";
import { Button } from "@/components/ui/button";
import { useGuardedLoader } from "./use-learner";

type Price = {
  interval: string;
  amount: number;
  active: boolean;
  version: number;
  planVersion: number;
};
type Order = {
  orderId: string;
  name: string;
  interval: string;
  amount: number;
  discount: number;
  refunded: number;
  status: string;
  created: number;
  periodStart: number | null;
  periodEnd: number | null;
};
type Summary = { enabled: boolean; prices: Price[]; orders: Order[] };
type Student = Summary & {
  name: string;
  active: boolean;
  expiresAt: string | null;
  subscriptionId: string | null;
  cancelAtEnd: boolean;
};
type Quote = {
  quote: string;
  amount: number;
  discount: number;
  interval: string;
  coupon: string | null;
  requestId: string;
};
type Coupon = {
  code: string;
  mode: string;
  value: number;
  active: boolean;
  starts: number;
  ends: number;
  perAccount: number;
  limit: number;
  version: number;
};
type Admin = Summary & {
  planVersion: number;
  coupons: Coupon[];
  subscriptions: {
    subscriptionId: string;
    uid: string;
    interval: string;
    periodEnd: number;
    revoked: boolean;
    cancelAtEnd: boolean;
    renewalFailed: boolean;
  }[];
  refunds: { orderId: string; amount: number; at: number; status: string }[];
  events: { orderId: string; sequence: number; status: string }[];
  audit: { ref: string; actor: string; action: string; at: string }[];
};
const field =
  "block min-w-0 w-full rounded-lg border border-border-strong bg-surface p-2 text-sm text-ink focus-visible:outline-brand";
const panel =
  "min-w-0 space-y-4 rounded-xl border border-border bg-surface p-5 text-sm text-ink [overflow-wrap:anywhere]";
const title = "font-display text-lg font-bold text-brand-strong";
const grid = "grid gap-3 sm:grid-cols-2";
function useCopy() {
  const hi = useLocale() === "hi";
  const t = (a: string, b: string) => (hi ? b : a);
  const labels: Record<string, string> = {
    monthly: "मासिक",
    quarterly: "त्रैमासिक",
    annual: "वार्षिक",
    created: "बना",
    pending: "लंबित",
    paid: "भुगतान हुआ",
    authorized: "अधिकृत",
    cancelled: "रद्द",
    expired: "समाप्त",
    failed: "विफल",
    refunded: "वापसी हुई",
    partially_refunded: "आंशिक वापसी",
    processed: "पूर्ण",
    retry: "पुनः प्रयास",
  };
  return {
    t,
    label: (s: string) => (hi ? (labels[s] ?? s) : s.replaceAll("_", " ")),
    money: (n: number) =>
      new Intl.NumberFormat(hi ? "hi-IN" : "en-IN", {
        style: "currency",
        currency: "INR",
        currencyDisplay: "code",
      }).format(n / 100),
    date: (n: string | number) => new Date(n).toLocaleDateString(hi ? "hi-IN" : "en-IN"),
  };
}
function Orders({
  orders,
  actions,
}: {
  orders: Order[];
  actions: (order: Order) => React.ReactNode;
}) {
  const { t, money, date, label } = useCopy();
  return (
    <section className={panel}>
      <h2 className={title}>{t("Transactions", "लेनदेन")}</h2>
      {!orders.length && <p>{t("No transactions yet.", "अभी कोई लेनदेन नहीं।")}</p>}
      {orders.map((o) => (
        <article key={o.orderId} className="space-y-2 border-t border-border pt-4">
          <div className="flex flex-wrap justify-between gap-2 font-semibold">
            <span>
              {o.name} · {label(o.interval)} · {date(o.created)}
            </span>
            <span>
              {money(o.amount)} · {label(o.status)}
            </span>
          </div>
          <p className="text-xs text-ink-soft">
            {t("Reference", "संदर्भ")} · {o.orderId}
          </p>
          {o.periodStart && o.periodEnd && (
            <p>
              {t("Billing period", "बिल अवधि")} · {date(o.periodStart)} – {date(o.periodEnd)}
            </p>
          )}
          <p>
            {t("Refunded", "वापस की गई राशि")} · {money(o.refunded)}
          </p>
          <div className="flex flex-wrap gap-2">{actions(o)}</div>
        </article>
      ))}
      <p className="text-xs text-ink-soft">
        {t(
          "Payment records only. Tax invoices are unavailable.",
          "केवल भुगतान रिकॉर्ड। कर चालान उपलब्ध नहीं हैं।",
        )}
      </p>
    </section>
  );
}
const pending = (o: Order) => ["created", "pending", "authorized"].includes(o.status);
export function StudentBilling() {
  const { t, money, label, date } = useCopy();
  const { data, loading, reload } = useGuardedLoader(() =>
    callBackend<object, Student>("studentBilling", { op: "history" }),
  );
  const [quote, setQuote] = useState<Quote | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function run(payload: { op: string } & Record<string, unknown>) {
    setBusy(true);
    setMessage("");
    try {
      const result = await callBackend<object, Quote>("studentBilling", payload);
      if (payload.op === "quote") setQuote({ ...result, requestId: crypto.randomUUID() });
      else {
        setQuote(null);
        reload();
        setMessage(t("Record updated. Check the status below.", "रिकॉर्ड बदला गया। नीचे स्थिति देखें।"));
      }
    } catch {
      setMessage(
        t(
          "Could not complete the request. Check the offer and refresh your history before retrying.",
          "अनुरोध पूरा नहीं हुआ। विकल्प जाँचें और इतिहास फिर लोड करें।",
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  if (loading) return <p role="status">{t("Loading…", "लोड हो रहा है…")}</p>;
  if (!data)
    return (
      <Button onClick={reload}>
        {t("Billing unavailable · Retry", "बिलिंग उपलब्ध नहीं · पुनः प्रयास करें")}
      </Button>
    );
  const canOrder =
    data.enabled &&
    data.prices.length > 0 &&
    !data.orders.some(pending) &&
    !(data.active && data.cancelAtEnd);
  return (
    <div className="space-y-4">
      <section className={panel}>
        <h2 className={title}>{t("Billing & membership history", "बिलिंग और सदस्यता इतिहास")}</h2>
        <p className="rounded-lg bg-brand-soft p-3">
          {data.enabled
            ? t(
                "Local simulation only. No money moves and no automatic charge will occur.",
                "केवल स्थानीय परीक्षण। कोई राशि नहीं ली जाएगी।",
              )
            : t(
                "Checkout is unavailable. Free learning continues.",
                "भुगतान उपलब्ध नहीं है। निःशुल्क पढ़ाई जारी है।",
              )}
        </p>
        {data.enabled && data.active && data.subscriptionId && (
          <>
            <p>
              {data.cancelAtEnd
                ? t("Cancelled at period end", "अवधि के अंत में रद्द")
                : t("Access through the current paid period", "वर्तमान अवधि तक पहुँच")}{" "}
              · {data.expiresAt && date(data.expiresAt)}
            </p>
            {!data.cancelAtEnd && (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  if (
                    window.confirm(
                      t(
                        "Keep access until this period ends and stop renewals?",
                        "अवधि पूरी होने पर नवीनीकरण रोकें?",
                      ),
                    )
                  )
                    void run({
                      op: "stopRenewal",
                      subscriptionId: data.subscriptionId,
                      confirm: true,
                    });
                }}
              >
                {t("Cancel at period end", "अवधि के अंत में रद्द करें")}
              </Button>
            )}
          </>
        )}
        {canOrder && (
          <form
            className="space-y-4"
            onChange={() => setQuote(null)}
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const coupon = String(form.get("coupon")).trim();
              setQuote(null);
              void run({
                op: "quote",
                interval: form.get("interval"),
                ...(coupon ? { coupon } : {}),
              });
            }}
          >
            <div className={grid}>
              <label>
                {t("Membership", "सदस्यता")}
                <select className={field}>
                  <option>{data.name}</option>
                </select>
              </label>
              <label>
                {t("Billing interval", "बिल अवधि")}
                <select name="interval" className={field}>
                  {data.prices.map((p) => (
                    <option value={p.interval} key={p.interval}>
                      {label(p.interval)} · {money(p.amount)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block">
              {t("Coupon (optional)", "कूपन (वैकल्पिक)")}
              <input name="coupon" maxLength={32} className={field} />
            </label>
            <Button type="submit" disabled={busy} variant="secondary">
              {t("Review price", "मूल्य जाँचें")}
            </Button>
          </form>
        )}
        {quote && canOrder && (
          <section className="space-y-3 rounded-xl bg-brand-soft p-4">
            <strong>
              {data.name} · {label(quote.interval)}
            </strong>
            <p>
              {t("Price", "मूल्य")} {money(quote.amount + quote.discount)} · {t("Discount", "छूट")}{" "}
              {money(quote.discount)}
            </p>
            <p className={title}>
              {t("Total", "कुल")} {money(quote.amount)}
            </p>
            <Button
              disabled={busy}
              onClick={() =>
                run({
                  op: "checkout",
                  interval: quote.interval,
                  ...(quote.coupon ? { coupon: quote.coupon } : {}),
                  requestId: quote.requestId,
                  quote: quote.quote,
                })
              }
            >
              {t("Confirm simulated order", "परीक्षण ऑर्डर की पुष्टि करें")}
            </Button>
          </section>
        )}
        <p role="status">{message}</p>
        <Button
          variant="ghost"
          onClick={() => {
            setQuote(null);
            reload();
          }}
        >
          {t("Refresh history", "इतिहास फिर लोड करें")}
        </Button>
      </section>
      <Orders
        orders={data.orders}
        actions={(o) =>
          pending(o) &&
          data.enabled && (
            <>
              <Button
                disabled={busy}
                variant="secondary"
                onClick={() => run({ op: "status", orderId: o.orderId })}
              >
                {t("Check status", "स्थिति जाँचें")}
              </Button>
              <Button
                disabled={busy}
                variant="ghost"
                onClick={() => run({ op: "cancelOrder", orderId: o.orderId })}
              >
                {t("Cancel order", "ऑर्डर रद्द करें")}
              </Button>
            </>
          )
        }
      />
    </div>
  );
}

function Table({
  heading,
  columns,
  rows,
}: {
  heading: string;
  columns: string[];
  rows: React.ReactNode[][];
}) {
  const { t } = useCopy();
  return (
    <section className={panel}>
      <h2 className={title}>{heading}</h2>
      {rows.length ? (
        <div role="region" aria-label={heading} tabIndex={0} className="overflow-x-auto">
          <table className="w-full min-w-96 table-fixed text-left">
            <thead className="bg-brand-soft">
              <tr>
                {columns.map((c) => (
                  <th key={c} scope="col" className="p-2">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-b border-border">
                  {r.map((v, j) => (
                    <td className="p-2 align-top" key={j}>
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>{t("No records yet.", "कोई रिकॉर्ड नहीं।")}</p>
      )}
    </section>
  );
}
export function AdminBilling() {
  const { t, money, date, label } = useCopy();
  const { data, loading, reload } = useGuardedLoader(() =>
    callBackend<object, Admin>("billingAdmin", { op: "overview" }),
  );
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  async function save(body: object) {
    setBusy(true);
    try {
      await callBackend("billingAdmin", body);
      setMessage(t("Saved and logged.", "सहेजा और दर्ज किया गया।"));
      reload();
    } catch {
      setMessage(t("Unable to save. Check values and refresh.", "सहेज नहीं सके। जानकारी फिर जाँचें।"));
    } finally {
      setBusy(false);
    }
  }
  if (loading) return <p role="status">{t("Loading…", "लोड हो रहा है…")}</p>;
  if (!data) return <Button onClick={reload}>{t("Unavailable · Retry", "पुनः प्रयास करें")}</Button>;
  const enabled = data.enabled;
  const time = (n: number) => new Date(n).toISOString().slice(0, 16);
  return (
    <div className="min-w-0 space-y-4">
      <section className={panel}>
        <h2 className={title}>{t("Payment provider", "भुगतान प्रदाता")}</h2>
        <p>
          {enabled
            ? t("Isolated mock · No gateway or charges", "स्थानीय परीक्षण · भुगतान बंद")
            : t("Not configured · Checkout disabled", "सेटअप नहीं हुआ · भुगतान बंद")}
        </p>
        <p role="status">{message}</p>
        <h2 className={title}>
          {t("Premium pricing", "प्रीमियम मूल्य")} · v{data.planVersion}
        </h2>
        <p>
          {t(
            "Prices apply only to this plan revision. Save a new price version after changing the plan.",
            "मूल्य केवल इस योजना संस्करण के लिए है। योजना बदलने पर फिर सहेजें।",
          )}
        </p>
        {["monthly", "quarterly", "annual"].map((interval) => {
          const p = data.prices.find((x) => x.interval === interval);
          return (
            <form
              key={interval}
              className="flex flex-wrap items-end gap-4 border-t border-border pt-3"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                void save({
                  op: "price",
                  price: {
                    interval,
                    version: p?.version ?? 0,
                    planVersion: data.planVersion,
                    currency: "INR",
                    amount: Number(f.get("amount")),
                    active: f.has("active"),
                  },
                });
              }}
            >
              <label>
                {label(interval)} · {t("INR paise", "पैसे")} · v{p?.version ?? 0}
                <input
                  type="number"
                  min="1"
                  required
                  name="amount"
                  disabled={!enabled}
                  className={field}
                  defaultValue={p?.amount}
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  disabled={!enabled}
                  name="active"
                  defaultChecked={p?.active && p.planVersion === data.planVersion}
                />{" "}
                {t("Active", "सक्रिय")}
              </label>
              <Button disabled={!enabled || busy} type="submit" size="sm">
                {t("Save price", "मूल्य सहेजें")}
              </Button>
            </form>
          );
        })}
      </section>
      <section className={panel}>
        <h2 className={title}>{t("Coupons", "कूपन")}</h2>
        {([null, ...data.coupons] as (Coupon | null)[]).map((c) => (
          <details key={c?.code ?? "new"}>
            <summary className="cursor-pointer font-semibold">
              {c
                ? c.code +
                  " · v" +
                  c.version +
                  " · " +
                  (c.active ? t("Active", "सक्रिय") : t("Inactive", "निष्क्रिय"))
                : t("New coupon", "नया कूपन")}
            </summary>
            <form
              className="mt-3 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                void save({
                  op: "coupon",
                  coupon: {
                    code: f.get("code"),
                    planId: "premium",
                    mode: f.get("mode"),
                    value: Number(f.get("value")),
                    starts: Date.parse(f.get("starts") + "Z"),
                    ends: Date.parse(f.get("ends") + "Z"),
                    limit: Number(f.get("limit")),
                    perAccount: Number(f.get("perAccount")),
                    active: f.has("active"),
                    version: c?.version ?? 0,
                  },
                });
              }}
            >
              <fieldset disabled={!enabled} className={grid}>
                <legend className="mb-2">Premium · UTC</legend>
                <label>
                  {t("Code", "कोड")}
                  <input
                    name="code"
                    required
                    minLength={3}
                    maxLength={32}
                    className={field}
                    defaultValue={c?.code}
                    readOnly={!!c}
                  />
                </label>
                <label>
                  {t("Discount type", "छूट का प्रकार")}
                  <select name="mode" className={field} defaultValue={c?.mode}>
                    <option value="fixed">{t("Fixed (paise)", "निश्चित (पैसे)")}</option>
                    <option value="percent">%</option>
                  </select>
                </label>
                {(["value", "limit", "perAccount"] as const).map((key, i) => (
                  <label key={key}>
                    {
                      [
                        t("Discount", "छूट"),
                        t("Total limit", "कुल सीमा"),
                        t("Limit per account", "प्रति खाता सीमा"),
                      ][i]
                    }
                    <input
                      name={key}
                      type="number"
                      required
                      min="1"
                      className={field}
                      defaultValue={c?.[key]}
                    />
                  </label>
                ))}
                {(["starts", "ends"] as const).map((k) => (
                  <label key={k}>
                    {k === "starts" ? t("Starts", "शुरू") : t("Ends", "समाप्त")} · UTC
                    <input
                      type="datetime-local"
                      required
                      className={field}
                      name={k}
                      defaultValue={c ? time(c[k]) : undefined}
                    />
                  </label>
                ))}
                <label>
                  <input name="active" type="checkbox" defaultChecked={c?.active} />{" "}
                  {t("Active", "सक्रिय")}
                </label>
              </fieldset>
              <Button type="submit" disabled={!enabled || busy}>
                {t("Save coupon", "कूपन सहेजें")}
              </Button>
            </form>
          </details>
        ))}
      </section>
      <Orders
        orders={data.orders}
        actions={(o) =>
          enabled && (
            <Button
              disabled={busy}
              variant="secondary"
              size="sm"
              onClick={() => save({ op: "reconcile", orderId: o.orderId })}
            >
              {t("Reconcile", "मिलान करें")}
            </Button>
          )
        }
      />
      <Table
        heading={t("Subscriptions", "सदस्यताएँ")}
        columns={[t("Account", "खाता"), t("Period end", "अवधि अंत"), t("Status", "स्थिति")]}
        rows={data.subscriptions.map((s) => [
          s.uid,
          date(s.periodEnd),
          s.revoked
            ? t("Revoked", "वापस ली गई")
            : s.periodEnd <= new Date().getTime()
              ? label("expired")
              : s.cancelAtEnd
                ? t("Ends this period", "अवधि अंत में बंद")
                : s.renewalFailed
                  ? t("Renewal failed", "नवीनीकरण विफल")
                  : t("Active", "सक्रिय"),
        ])}
      />
      <Table
        heading={t("Refunds", "वापसी")}
        columns={[t("Order", "ऑर्डर"), t("Amount", "राशि"), t("Date", "तिथि")]}
        rows={data.refunds.map((r) => [r.orderId, money(r.amount), date(r.at)])}
      />
      <Table
        heading={t("Event reconciliation", "घटना मिलान")}
        columns={[t("Order", "ऑर्डर"), t("Sequence", "क्रम"), t("Status", "स्थिति")]}
        rows={data.events.map((r) => [r.orderId, r.sequence, label(r.status)])}
      />
      <Table
        heading={t("Billing audit", "बिलिंग इतिहास")}
        columns={[
          t("Action", "कार्रवाई"),
          t("Reference", "संदर्भ"),
          t("Actor", "कर्ता"),
          t("Date", "तिथि"),
        ]}
        rows={data.audit.map((r) => [r.action, r.ref, r.actor, date(r.at)])}
      />
    </div>
  );
}
