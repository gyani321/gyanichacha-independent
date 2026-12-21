"use client";
import { useLocale } from "next-intl";
import { useState } from "react";
import { callBackend } from "@/lib/firebase/callable-transport";
import { Button } from "@/components/ui/button";
export function PrivacyControls() {
  const hi = useLocale() === "hi";
  const kinds = hi
    ? {
        access: "पूर्ण डेटा",
        correction: "सुधार",
        withdrawal: "सहमति वापसी",
        deletion: "खाता हटाना",
        grievance: "शिकायत",
      }
    : {
        access: "Full data access",
        correction: "Correction",
        withdrawal: "Consent withdrawal",
        deletion: "Account deletion",
        grievance: "Grievance",
      };
  const [message, set] = useState(""),
    [busy, setBusy] = useState(false),
    [kind, choose] = useState("access");
  async function run(op: string) {
    if (
      op === "request" &&
      !window.confirm(
        (hi ? "समीक्षा अनुरोध भेजें? " : "Submit for review? ") + kinds[kind as keyof typeof kinds],
      )
    )
      return;
    setBusy(true);
    set("");
    try {
      const res = await callBackend<object, { open?: Array<keyof typeof kinds> }>(
        "accountPrivacy",
        op === "request" ? { op, kind, confirm: true } : { op },
      );
      if (op === "export") {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([JSON.stringify(res, null, 2)], { type: "application/json" }),
        );
        a.download = "my-account.json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      } else if (res.open)
        set(
          res.open.map((k) => kinds[k]).join(", ") ||
            (hi ? "कोई लंबित अनुरोध नहीं" : "No pending requests"),
        );
      else set(hi ? "समीक्षा के लिए दर्ज किया गया" : "Recorded for review");
    } catch {
      set(
        hi
          ? "सक्रिय सत्यापित खाता आवश्यक है। पुनः प्रयास करें।"
          : "Requires an active verified account. Please retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <fieldset disabled={busy} className="space-y-3 rounded-xl border p-4">
      <legend className="font-semibold">{hi ? "गोपनीयता" : "Privacy"}</legend>
      <p className="text-sm">
        {hi
          ? "डाउनलोड में केवल खाते की मूल जानकारी है। अनुरोध की समीक्षा होगी। सहमति वापसी या खाता हटाना तत्काल नहीं है।"
          : "Download includes basic account details only. Requests enter manual review. Withdrawal and deletion are not immediate."}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void run("export")}>
          {hi ? "खाता डाउनलोड" : "Download account"}
        </Button>
        <Button variant="secondary" onClick={() => void run("status")}>
          {hi ? "लंबित अनुरोध" : "Pending requests"}
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <select
          className="rounded border bg-surface p-2"
          aria-label={hi ? "अनुरोध" : "Request"}
          value={kind}
          onChange={(e) => choose(e.target.value)}
        >
          {Object.entries(kinds).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <Button onClick={() => void run("request")}>{hi ? "अनुरोध भेजें" : "Submit request"}</Button>
      </div>
      <p role="status">{busy ? "…" : message}</p>
    </fieldset>
  );
}
