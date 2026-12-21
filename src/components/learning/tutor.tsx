"use client";
import { useLocale } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { callBackend } from "@/lib/firebase/callable-transport";
import { useGuardedLoader } from "./use-learner";
import { getThemeIdForGrade } from "@/themes";

const names = {
  ask: ["Ask a doubt", "सवाल पूछें"],
  explain: ["Explain a concept", "अवधारणा समझें"],
  steps: ["Step by step", "चरणों में समझें"],
  summary: ["Lesson summary", "पाठ का सार"],
  practice: ["Practice questions", "अभ्यास प्रश्न"],
  revision: ["Revision", "दोहराएँ"],
  resources: ["Learning resources", "अध्ययन सामग्री"],
} as const;
type Mode = keyof typeof names;
type Source = {
  id: string;
  revision: string;
  subject: string;
  topic: string;
  chapter: string;
  title: string;
};
type Policy = {
  enabled: boolean;
  free: number;
  premium: number;
  length: number;
  days: number;
  modes: Mode[];
};
type Home = Pick<Policy, "length" | "modes" | "days"> & {
  state: string;
  choices: Source[];
  board: string;
  grade: number;
  stream: string | null;
  preferred: string[];
  used: number;
  more: boolean;
  history: { id: string; started: number; mode: Mode }[];
};
type Chat = {
  state: string;
  id: string;
  source: Source;
  used: number;
  allowance: number;
  messages: { question: string; text: string; practice: boolean }[];
  recommendation: "resume" | "review" | "note" | null;
};
const panel = "rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6 space-y-4 min-w-0";
const field =
  "mt-1 block w-full min-w-0 rounded-lg border border-stone-300 bg-white px-3 py-2 text-base text-ink focus:outline-brand";
const heading = "font-display text-xl font-bold text-brand-strong";
const api = <T,>(data: object) => callBackend<object, T>("studentTutor", data);
function useCopy() {
  const hi = useLocale() === "hi";
  return (a: string, b: string) => (hi ? b : a);
}
function Notice({ retry }: { retry?: () => void }) {
  const t = useCopy();
  return (
    <p role="status">
      {retry ? (
        <>
          {t("Unavailable for this account or request.", "इस खाते या अनुरोध के लिए उपलब्ध नहीं।")}{" "}
          <Button onClick={retry}>{t("Retry", "फिर कोशिश करें")}</Button>
        </>
      ) : (
        t("Loading…", "लोड हो रहा है…")
      )}
    </p>
  );
}
function MathText({ value }: { value: string }) {
  return (
    <>
      {value.split(/(\d+\/\d+|\^\d+)/g).map((s, i) =>
        i % 2 ? (
          s.startsWith("^") ? (
            <sup key={i}>{s.slice(1)}</sup>
          ) : (
            <span
              key={i}
              className="mx-1 inline-flex flex-col align-middle text-center text-sm leading-tight"
              aria-label={s}
            >
              <span className="border-b">{s.split("/")[0]}</span>
              {s.split("/")[1]}
            </span>
          )
        ) : (
          s
        ),
      )}
    </>
  );
}
export function Tutor() {
  const t = useCopy(),
    params = useSearchParams(),
    source = params.get("source") || undefined;
  const load = useGuardedLoader((learner) =>
    learner
      ? Promise.resolve({ state: "offline" } as Home)
      : api<Home>({ op: "home", ...(source ? { source } : {}) }),
  );
  const h = load.data;
  if (!h) return <Notice retry={load.error ? load.reload : undefined} />;
  return (
    <main className="mx-auto max-w-6xl space-y-5 text-ink">
      <header className="rounded-2xl bg-[#143e32] p-5 text-white sm:p-7">
        <p className="text-sm font-semibold text-[#e6ccac]">
          {t("GYANICHACHA · AI TUTOR", "ज्ञानीचाचा · AI ट्यूटर")}
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold">
          {t("What would you like to understand?", "आप क्या समझना चाहते हैं?")}
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6">
          {t(
            "AI educational assistant · Local simulation only. Responses may be wrong. Check your lesson and ask a teacher or trusted adult. Never share personal information.",
            "AI अध्ययन सहायक · केवल स्थानीय सिमुलेशन। जवाब गलत हो सकते हैं। पाठ से जाँचें और शिक्षक या विश्वसनीय वयस्क से पूछें। निजी जानकारी न दें।",
          )}
        </p>
      </header>
      {h.state === "ready" ? (
        <Desk initial={h} source={source} />
      ) : (
        <div className={panel} role="status">
          {h.state === "paused"
            ? t(
                "Tutor and history are paused until you submit your assessment.",
                "मूल्यांकन जमा करने तक ट्यूटर और इतिहास बंद हैं।",
              )
            : t(
                "The tutor is unavailable. No live AI provider is connected.",
                "ट्यूटर उपलब्ध नहीं है। कोई लाइव AI सेवा नहीं जुड़ी है।",
              )}{" "}
          <Link className="underline" href="/subjects">
            {t("My subjects", "मेरे विषय")}
          </Link>
        </div>
      )}
    </main>
  );
}
function Desk({ initial, source }: { initial: Home; source?: string }) {
  const t = useCopy();
  const [home, setHome] = useState(initial),
    [page, setPage] = useState(0);
  const [selected, select] = useState(home.choices.find((c) => c.id === source) ?? home.choices[0]);
  const [chat, setChat] = useState<Chat>(),
    [busy, setBusy] = useState(false),
    [failed, fail] = useState(false);
  const [mode, setMode] = useState(home.modes[0]),
    [lang, setLang] = useState(home.preferred[0] ?? "en"),
    [question, ask] = useState("");
  const [request, setRequest] = useState("");
  const prompts = [
    t("Explain the main idea.", "मुख्य बात समझाएँ।"),
    t("How can I check my understanding?", "मैं अपनी समझ कैसे जाँचूँ?"),
  ];
  function reset(s = selected) {
    select(s);
    setChat(undefined);
    ask("");
    setRequest("");
    fail(false);
  }
  async function run(job: () => Promise<void>) {
    setBusy(true);
    fail(false);
    try {
      await job();
    } catch {
      fail(true);
      setChat(undefined);
    } finally {
      setBusy(false);
    }
  }
  async function refresh(n = 0) {
    const next = await api<Home>({ op: "home", page: n, ...(source ? { source } : {}) });
    if (next.state !== "ready") {
      window.location.reload();
      return;
    }
    setHome(next);
    setPage(n);
  }
  async function open(data: object) {
    const response = await api<Chat>(data);
    if (response.state !== "ok") throw Error();
    reset(response.source);
    setChat(response);
    await refresh();
  }
  const advice = {
    resume: t("Continue your unfinished lesson.", "अपना अधूरा पाठ जारी रखें।"),
    review: t(
      "A released score on this topic was below 50%. Revisit this lesson.",
      "इस विषय में एक जारी अंक 50% से कम था। यह पाठ दोहराएँ।",
    ),
    note: t("Review these published notes.", "प्रकाशित नोट्स दोहराएँ।"),
  };
  return (
    <fieldset
      disabled={busy}
      aria-busy={busy}
      data-theme={getThemeIdForGrade(home.grade)}
      className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_17rem]"
    >
      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className={heading}>
            {home.board.toUpperCase()} · {t("Class", "कक्षा")} {home.grade} {home.stream}
          </h2>
          <Button variant="soft" size="sm" onClick={() => reset()}>
            + {t("New conversation", "नई बातचीत")}
          </Button>
        </div>
        {selected ? (
          <>
            <div className="grid min-w-0 gap-3 rounded-xl bg-[#edf3e9] p-3 text-sm font-semibold sm:grid-cols-2">
              <label className="min-w-0">
                {t("Subject", "विषय")}
                <select
                  className={field}
                  value={selected.subject}
                  onChange={(e) => reset(home.choices.find((c) => c.subject === e.target.value))}
                >
                  {Array.from(new Set([selected, ...home.choices].map((c) => c.subject))).map(
                    (v) => (
                      <option key={v}>{v}</option>
                    ),
                  )}
                </select>
              </label>
              <label className="min-w-0">
                {t("Topic and lesson", "विषयवस्तु और पाठ")}
                <select
                  className={field}
                  value={selected.id}
                  onChange={(e) => reset(home.choices.find((c) => c.id === e.target.value))}
                >
                  {[
                    selected,
                    ...home.choices.filter(
                      (c) => c.id !== selected.id && c.subject === selected.subject,
                    ),
                  ].map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </label>
              <p className="sm:col-span-2 [overflow-wrap:anywhere]">
                {selected.chapter} / {selected.topic} ·{" "}
                <Link className="underline" href={"/learn/" + encodeURIComponent(selected.id)}>
                  {selected.title}
                </Link>
              </p>
            </div>
            <div
              aria-live="polite"
              className="max-h-80 space-y-3 overflow-y-auto [overflow-wrap:anywhere]"
              ref={(el) => {
                if (el) el.scrollTop = el.scrollHeight;
              }}
            >
              {chat?.messages.map((m, i) => (
                <div key={i} className="space-y-2">
                  <p className="ml-auto w-fit max-w-[90%] rounded-xl bg-[#edf3e9] px-4 py-2">
                    <MathText value={m.question} />
                  </p>
                  <p className="whitespace-pre-line border-l-2 border-[#995735] pl-4 leading-7">
                    <strong className="block text-sm text-[#834928]">
                      {t("GyaniChacha · Simulation", "ज्ञानीचाचा · सिमुलेशन")}
                    </strong>
                    <MathText value={m.text} />
                  </p>
                </div>
              ))}
            </div>
            {chat?.recommendation && (
              <p className="rounded-lg bg-stone-100 p-3 text-sm">
                {t("From your learning records", "आपके अध्ययन रिकॉर्ड से")} ·{" "}
                {advice[chat.recommendation]}
              </p>
            )}
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                const requestId = request || crypto.randomUUID();
                setRequest(requestId);
                void run(() =>
                  open({
                    op: "send",
                    ...(chat ? { id: chat.id } : {}),
                    source: selected.id,
                    revision: selected.revision,
                    turn: { requestId, mode, language: lang, question },
                  }),
                );
              }}
            >
              <div className="grid gap-3 text-sm sm:grid-cols-2">
                <label>
                  {t("Study mode", "अध्ययन विधि")}
                  <select
                    className={field}
                    value={mode}
                    onChange={(e) => {
                      setMode(e.target.value as Mode);
                      setRequest("");
                    }}
                  >
                    {home.modes.map((m) => (
                      <option key={m} value={m}>
                        {t(names[m][0], names[m][1])}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("Reply language", "उत्तर की भाषा")}
                  <select
                    className={field}
                    value={lang}
                    onChange={(e) => {
                      setLang(e.target.value);
                      setRequest("");
                    }}
                  >
                    <option value="en">English</option>
                    <option value="hi">हिन्दी</option>
                    <option value="hinglish">Hinglish</option>
                  </select>
                </label>
              </div>
              {!chat && (
                <div className="flex flex-wrap gap-2">
                  {prompts.map((q) => (
                    <Button
                      type="button"
                      variant="soft"
                      size="sm"
                      key={q}
                      onClick={() => {
                        ask(q);
                        setRequest("");
                      }}
                    >
                      {q}
                    </Button>
                  ))}
                </div>
              )}
              <label className="block text-sm">
                {t("Your question", "आपका सवाल")}
                <textarea
                  required
                  maxLength={home.length}
                  rows={2}
                  className={field}
                  value={question}
                  onChange={(e) => {
                    ask(e.target.value);
                    setRequest("");
                  }}
                />
              </label>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <small>
                  {question.length}/{home.length} · {t("Today", "आज")}{" "}
                  {chat ? chat.used + "/" + chat.allowance : home.used}
                </small>
                <Button disabled={!question.trim()} type="submit">
                  {busy
                    ? t("Loading…", "लोड हो रहा है…")
                    : failed
                      ? t("Retry", "फिर कोशिश करें")
                      : t("Ask GyaniChacha", "ज्ञानीचाचा से पूछें")}
                </Button>
              </div>
            </form>
          </>
        ) : (
          <p>{t("No eligible lessons yet.", "अभी कोई उपलब्ध पाठ नहीं है।")}</p>
        )}
        {failed && (
          <p role="alert">
            {t(
              "Check access, daily limits and question safety. Refresh or try again.",
              "पहुँच, दैनिक सीमा और सवाल की सुरक्षा जाँचें। फिर कोशिश करें।",
            )}
          </p>
        )}
      </section>
      <aside className={panel}>
        <h2 className={heading}>{t("Conversations", "बातचीत")}</h2>
        <p className="text-sm">
          {t("Local history in days", "स्थानीय इतिहास के दिन")} · {home.days}
        </p>
        {!home.history.length && (
          <p className="text-sm text-muted">
            {t("Your first conversation will appear here.", "आपकी पहली बातचीत यहाँ दिखेगी।")}
          </p>
        )}
        {home.history.map((h) => (
          <div key={h.id} className="border-t border-stone-200 pt-3">
            <button
              className="block text-left font-semibold underline"
              onClick={() => void run(() => open({ op: "read", id: h.id }))}
            >
              {t(names[h.mode][0], names[h.mode][1])} · {new Date(h.started).toLocaleString()}
            </button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                if (confirm(t("Delete this conversation?", "बातचीत मिटाएँ?")))
                  void run(async () => {
                    await api({ op: "delete", id: h.id });
                    reset();
                    await refresh();
                  });
              }}
            >
              {t("Delete", "मिटाएँ")}
            </Button>
          </div>
        ))}
        {page > 0 && (
          <Button variant="ghost" onClick={() => void run(() => refresh(page - 1))}>
            {t("Newer", "नए")}
          </Button>
        )}
        {home.more && (
          <Button variant="ghost" onClick={() => void run(() => refresh(page + 1))}>
            {t("Older", "पुराने")}
          </Button>
        )}
      </aside>
    </fieldset>
  );
}
type Stats = { local: boolean; settings: Policy; requests: number; errors: number };
export function TutorAdmin() {
  const t = useCopy();
  const load = useGuardedLoader(() => callBackend<object, Stats>("tutorAdmin", {}));
  const [status, setStatus] = useState("");
  if (!load.data) return <Notice retry={load.error ? load.reload : undefined} />;
  const { local, requests, errors, settings: s } = load.data;
  const fields = [
    ["free", t("Free requests per day", "मुफ़्त दैनिक अनुरोध"), 0, 100],
    ["premium", t("Premium requests per day", "प्रीमियम दैनिक अनुरोध"), 0, 100],
    ["length", t("Question character limit", "सवाल की अक्षर सीमा"), 40, 600],
    ["days", t("Retention in days", "संग्रह के दिन"), 1, 30],
  ] as const;
  return (
    <section className="mx-auto max-w-4xl space-y-5 text-ink">
      <h1 className="font-display text-3xl font-bold">{t("AI Tutor settings", "AI ट्यूटर सेटिंग")}</h1>
      <div className={panel}>
        <h2 className={heading}>
          {local ? t("Isolated simulation", "स्थानीय सिमुलेशन") : t("Unavailable", "अनुपलब्ध")}
        </h2>
        <p>
          {t(
            "No live provider configured. Adult test accounts only.",
            "लाइव सेवा नहीं जुड़ी है। केवल वयस्क परीक्षण खाते।",
          )}
        </p>
        <p>
          {t("Today (UTC) · Requests", "आज (UTC) · अनुरोध")} {requests} ·{" "}
          {t("Provider errors", "सेवा त्रुटियाँ")} {errors}
        </p>
      </div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          setStatus("busy");
          try {
            await callBackend("tutorAdmin", {
              save: {
                enabled: f.has("enabled"),
                modes: f.getAll("mode"),
                ...Object.fromEntries(fields.map(([k]) => [k, Number(f.get(k))])),
              },
            });
            setStatus("saved");
            load.reload();
          } catch {
            setStatus("error");
          }
        }}
      >
        <fieldset disabled={!local || status === "busy"} className={panel}>
          <label className="font-semibold">
            <input type="checkbox" name="enabled" defaultChecked={s.enabled} />{" "}
            {t("Enable local tutor", "स्थानीय ट्यूटर चालू करें")}
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map(([k, name, min, max]) => (
              <label key={k}>
                {name}
                <input
                  className={field}
                  name={k}
                  required
                  type="number"
                  min={min}
                  max={max}
                  defaultValue={s[k]}
                />
              </label>
            ))}
          </div>
          <h2 className={heading}>{t("Study modes", "अध्ययन विधियाँ")}</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {(Object.keys(names) as Mode[]).map((k) => (
              <label key={k}>
                <input type="checkbox" name="mode" value={k} defaultChecked={s.modes.includes(k)} />{" "}
                {t(names[k][0], names[k][1])}
              </label>
            ))}
          </div>
          <p className="rounded-xl bg-[#edf3e9] p-4 text-sm">
            {t(
              "Safety controls are locked. Current authorized sources only. Active attempts pause help. Personal data and unsafe links are filtered.",
              "सुरक्षा नियंत्रण अनिवार्य हैं। केवल वर्तमान अधिकृत स्रोत। मूल्यांकन के दौरान सहायता बंद है। निजी जानकारी और असुरक्षित लिंक फ़िल्टर होते हैं।",
            )}
          </p>
          {local && <Button type="submit">{t("Save settings", "सेटिंग सहेजें")}</Button>}{" "}
          <span role="status">
            {status === "saved"
              ? t("Saved", "सहेजा")
              : status === "error"
                ? t("Check settings and retry.", "सेटिंग जाँचें और फिर कोशिश करें।")
                : ""}
          </span>
        </fieldset>
      </form>
    </section>
  );
}
