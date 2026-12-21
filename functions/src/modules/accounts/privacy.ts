import { onCall } from "firebase-functions/v2/https";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { db } from "./provisioning";
import { auditInTx, loadCmsCaller } from "../cms/shared";
import { parseInput } from "../../utils/validation";

const kinds = ["access", "correction", "withdrawal", "deletion", "grievance"] as const;
const input = z.union([
  z.object({ op: z.literal("export") }).strict(),
  z.object({ op: z.literal("status") }).strict(),
  z.object({ op: z.literal("request"), kind: z.enum(kinds), confirm: z.literal(true) }).strict(),
]);
export const accountPrivacy = onCall({ enforceAppCheck: false, cors: true }, async (req) => {
  const { uid } = await loadCmsCaller(req);
  const data = parseInput(input, req.data);
  const store = db();
  const ref = (kind: string) => store.doc("privacyRequests/" + uid + "_" + kind);
  if (data.op === "status") {
    const rows = await store.getAll(...kinds.map(ref));
    return { open: kinds.filter((_, i) => rows[i]?.get("status") === "open") };
  }
  return store.runTransaction(async (tx) => {
    if (data.op === "export") {
      const account = await tx.get(store.doc("users/" + uid));
      await auditInTx(tx, uid, "privacy_export", uid, "account");
      return {
        email: req.auth?.token.email,
        displayName: req.auth?.token.name ?? null,
        accountStatus: account.get("accountStatus"),
        generatedAt: new Date().toISOString(),
      };
    }
    const record = ref(data.kind);
    if ((await tx.get(record)).get("status") !== "open") {
      tx.set(record, {
        uid,
        kind: data.kind,
        status: "open",
        requestedAt: FieldValue.serverTimestamp(),
      });
      await auditInTx(tx, uid, "privacy_request", uid, data.kind);
    }
    return { status: "open" };
  });
});
