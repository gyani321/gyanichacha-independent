import { useTranslations } from "next-intl";
import { useCallback } from "react";
import { accountErrorCode } from "@/services/cms/cms-service";

export function useCmsError() {
  const t = useTranslations("auth.cms.feedback");
  return useCallback(
    (error: unknown) => {
      const code = accountErrorCode(error).replace(/^auth\//, "");
      // Only classify known messages. Never echo a backend payload.
      const detail = error instanceof Error ? error.message : "";
      if (code === "failed-precondition") {
        if (detail.includes("open revision")) return t("openDraft");
        if (
          /outside the selected academic|outside this curriculum|does not belong|Choose a subject/.test(
            detail,
          )
        )
          return t("context");
        if (detail.includes("approved or published questions")) return t("set");
        if (detail.includes("Revision changed")) return t("stale");
      }
      const key =
        code === "invalid-argument"
          ? "invalid"
          : code === "failed-precondition"
            ? "state"
            : code === "already-exists"
              ? "duplicate"
              : code === "permission-denied"
                ? "denied"
                : code === "unauthenticated"
                  ? "login"
                  : code === "not-found"
                    ? "missing"
                    : code === "resource-exhausted"
                      ? "limit"
                      : ["unavailable", "deadline-exceeded", "network-request-failed"].includes(
                            code,
                          )
                        ? "network"
                        : "server";
      const ref =
        error && typeof error === "object" && "reference" in error ? error.reference : null;
      return t(key) + (typeof ref === "string" && /^[0-9a-f-]{36}$/i.test(ref) ? " · " + ref : "");
    },
    [t],
  );
}
