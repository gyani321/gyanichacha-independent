import { onCall } from "firebase-functions/v2/https";
import { z } from "zod";
import { parseInput } from "../../utils/validation";
import { db } from "../accounts/provisioning";
import { auditInTx, failedPrecondition, isoOf, loadCmsCaller } from "./shared";

/**
 * In-app notifications (Phase 5G.4). Documents are written server-side on
 * workflow events; these callables list/mark only the caller's own.
 * No email/SMS delivery exists in the emulator sprint.
 */

const listInput = z.object({
  limit: z.number().int().min(1).max(50).optional(),
  unreadOnly: z.boolean().optional(),
});

export const listMyNotifications = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const caller = await loadCmsCaller(request);
    const parsed = parseInput(listInput, request.data ?? {});
    // Phase 5J.3: equality-only + in-memory sort (composite-index fix).
    let query = db().collection("notifications").where("uid", "==", caller.uid);
    if (parsed.unreadOnly) {
      query = query.where("read", "==", false);
    }
    const limit = Math.min(parsed.limit ?? 20, 50);
    const snap = await query.limit(500).get();
    const sorted = snap.docs.filter(row=>!row.get('learning')).sort((a, b) => {
      const ams = (a.data().createdAt as { toDate?: () => Date } | undefined)?.toDate?.()?.getTime() ?? 0;
      const bms = (b.data().createdAt as { toDate?: () => Date } | undefined)?.toDate?.()?.getTime() ?? 0;
      return bms - ams;
    });
    return {
      notifications: sorted.slice(0, limit).map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          type: data.type ?? null,
          title: data.title ?? null,
          body: data.body ?? null,
          relatedId: data.relatedId ?? null,
          read: data.read === true,
          createdAt: isoOf(data.createdAt),
        };
      }),
    };
  },
);

export const markNotificationRead = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const caller = await loadCmsCaller(request);
    const input = parseInput(
      z.object({ notificationId: z.string().trim().min(1).max(200) }),
      request.data ?? {},
    );
    const store = db();
    const ref = store.doc(`notifications/${input.notificationId}`);
    await store.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw failedPrecondition("Notification was not found.");
      const data = snap.data() as Record<string, unknown>;
      if (String(data.uid ?? "") !== caller.uid) {
        throw failedPrecondition("Notification was not found.");
      }
      tx.update(ref, { read: true });
      await auditInTx(tx, caller.uid, "notification_read", caller.uid, `notification:${input.notificationId}`);
    });
    return { updated: true };
  },
);
