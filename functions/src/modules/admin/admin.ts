import { onCall, type CallableRequest } from "firebase-functions/v2/https";
import { z } from "zod";
import { parseInput } from "../../utils/validation";
import { permissionDenied } from "../../utils/errors";
import {
  assertBackendAccountAccess,
  db,
  loadUserDoc,
  requireVerifiedEmail,
} from "../accounts/provisioning";
import { hasPermission, permissionsForRole, type AdminPermission } from "./permissions";

/**
 * Administrative read callables (Phase 5A, emulator-only).
 *
 * Every operation rechecks server-side: verified email, provisioned active
 * account, and the permission granted to the account's stored role.
 * Client-supplied roles/claims are never trusted. No role modification,
 * deletion, impersonation or export endpoints exist in this subphase.
 */

export interface AdminCaller {
  uid: string;
  role: string;
  permissions: readonly AdminPermission[];
}

export async function requireAdmin(
  request: CallableRequest,
  permission: AdminPermission,
): Promise<AdminCaller> {
  await assertBackendAccountAccess(request);
  const { uid } = requireVerifiedEmail(request);
  const user = await loadUserDoc(uid);
  if (!user || user.accountStatus !== "active") {
    throw permissionDenied("An active provisioned account is required.");
  }
  const role = user.role ?? "";
  if (!hasPermission(role, permission)) {
    throw permissionDenied("This account does not have permission for this operation.");
  }
  return { uid, role, permissions: permissionsForRole(role) };
}

export const getAdminContext = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "admin.access");
  return {
    uid: caller.uid,
    role: caller.role,
    permissions: [...caller.permissions],
    isSuperAdmin: caller.role === "super-admin",
  };
});

async function countRole(role: string): Promise<number> {
  const snap = await db().collection("users").where("role", "==", role).count().get();
  return snap.data().count;
}

async function countWhere(collection: string, field: string, value: string): Promise<number> {
  const snap = await db().collection(collection).where(field, "==", value).count().get();
  return snap.data().count;
}

export const getAdminOverview = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  await requireAdmin(request, "admin.overview");
  const store = db();
  const [
    learners,
    parents,
    admins,
    boards,
    curricula,
    publishedCurricula,
    pendingReviews,
    recentAuditSnap,
  ] = await Promise.all([
    (async () => {
      // Adult learners + guardian-managed profiles are both under users /
      // studentProfiles; count Auth-linked student accounts from users,
      // and guardian-managed profiles from studentProfiles.
      const [students, managed] = await Promise.all([
        countRole("student"),
        store
          .collection("studentProfiles")
          .where("accountKind", "==", "guardian-managed-learner")
          .count()
          .get()
          .then((s) => s.data().count),
      ]);
      return students + managed;
    })(),
    countRole("parent"),
    Promise.all([
      countRole("admin"),
      countRole("super-admin"),
      countRole("editor"),
      countRole("reviewer"),
    ]).then((counts) => counts.reduce((a, b) => a + b, 0)),
    store
      .collection("boards")
      .count()
      .get()
      .then((s) => s.data().count),
    store
      .collection("curricula")
      .count()
      .get()
      .then((s) => s.data().count),
    countWhere("curricula", "status", "published"),
    countWhere("curricula", "status", "in_review"),
    store.collection("auditLogs").orderBy("createdAt", "desc").limit(10).get(),
  ]);

  const recentActivity = recentAuditSnap.docs.map((docSnap) => {
    const data = docSnap.data() as Record<string, unknown>;
    return {
      id: docSnap.id,
      action: typeof data.action === "string" ? data.action : "unknown",
      actorUid: typeof data.actorUid === "string" ? data.actorUid : null,
      createdAt:
        data.createdAt && typeof (data.createdAt as { toDate?: unknown }).toDate === "function"
          ? (data.createdAt as { toDate: () => Date }).toDate().toISOString()
          : null,
    };
  });

  return {
    synthetic: true,
    counts: {
      learners,
      parents,
      administrators: admins,
      boards,
      curricula,
      publishedCurricula,
      pendingReviews,
    },
    recentActivity,
  };
});

const listUsersSchema = z
  .object({
    role: z
      .enum(["student", "parent", "teacher", "reviewer", "admin", "super-admin", "editor"])
      .optional(),
    status: z.enum(["active", "suspended", "deletion_pending", "deleted"]).optional(),
    limit: z.number().int().min(1).max(50).optional(),
    cursor: z.string().optional(),
  })
  .strict();

export const listAdminUsers = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  await requireAdmin(request, "users.read");
  const input = parseInput(listUsersSchema, request.data ?? {});
  const pageSize = input.limit ?? 20;

  // Phase 5J.3: equality-only + in-memory sort (composite-index fix);
  // the ISO-date cursor contract is preserved as a date threshold.
  let query: FirebaseFirestore.Query = db().collection("users");
  if (input.role) query = query.where("role", "==", input.role);
  if (input.status) query = query.where("accountStatus", "==", input.status);
  const snap = await query.limit(500).get();
  let allDocs = [...snap.docs].sort((a, b) => {
    const ams = (a.data().createdAt as { toDate?: () => Date } | undefined)?.toDate?.()?.getTime() ?? 0;
    const bms = (b.data().createdAt as { toDate?: () => Date } | undefined)?.toDate?.()?.getTime() ?? 0;
    return bms - ams || a.id.localeCompare(b.id);
  });
  if (input.cursor) {
    const cursorMs = Date.parse(input.cursor);
    if (!Number.isNaN(cursorMs)) {
      allDocs = allDocs.filter((d) => {
        const ms = (d.data().createdAt as { toDate?: () => Date } | undefined)?.toDate?.()?.getTime() ?? 0;
        return ms < cursorMs;
      });
    }
  }
  const docs = allDocs.slice(0, pageSize);
  const users = docs.map((docSnap) => {
    const data = docSnap.data() as Record<string, unknown>;
    // Minimal fields only: no email, tokens, evidence or child data.
    return {
      uid: docSnap.id,
      displayName: typeof data.displayName === "string" ? data.displayName : null,
      role: typeof data.role === "string" ? data.role : null,
      accountKind: typeof data.accountKind === "string" ? data.accountKind : null,
      accountStatus: typeof data.accountStatus === "string" ? data.accountStatus : null,
      emailVerified: data.emailVerified === true,
      createdAt:
        data.createdAt && typeof (data.createdAt as { toDate?: unknown }).toDate === "function"
          ? (data.createdAt as { toDate: () => Date }).toDate().toISOString()
          : null,
    };
  });
  const last = docs[docs.length - 1];
  const lastCreated =
    last?.data().createdAt &&
    typeof (last.data().createdAt as { toDate?: unknown }).toDate === "function"
      ? (last.data().createdAt as { toDate: () => Date }).toDate().toISOString()
      : null;
  return {
    users,
    nextCursor: allDocs.length > pageSize ? lastCreated : null,
  };
});

const listAuditSchema = z
  .object({
    limit: z.number().int().min(1).max(50).optional(),
    cursor: z.string().optional(),
  })
  .strict();

export const listAdminAuditLogs = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    await requireAdmin(request, "audit.read");
    const input = parseInput(listAuditSchema, request.data ?? {});
    const pageSize = input.limit ?? 20;

    let query = db().collection("auditLogs").orderBy("createdAt", "desc");
    if (input.cursor) {
      const cursorDate = new Date(input.cursor);
      if (!Number.isNaN(cursorDate.getTime())) {
        query = query.startAfter(cursorDate);
      }
    }
    const snap = await query.limit(pageSize + 1).get();
    const docs = snap.docs.slice(0, pageSize);
    const entries = docs.map((docSnap) => {
      const data = docSnap.data() as Record<string, unknown>;
      return {
        id: docSnap.id,
        action: typeof data.action === "string" ? data.action : "unknown",
        actorUid: typeof data.actorUid === "string" ? data.actorUid : null,
        subjectUid: typeof data.subjectUid === "string" ? data.subjectUid : null,
        source: typeof data.source === "string" ? data.source : null,
        createdAt:
          data.createdAt && typeof (data.createdAt as { toDate?: unknown }).toDate === "function"
            ? (data.createdAt as { toDate: () => Date }).toDate().toISOString()
            : null,
      };
    });
    const last = docs[docs.length - 1];
    const lastCreated =
      last?.data().createdAt &&
      typeof (last.data().createdAt as { toDate?: unknown }).toDate === "function"
        ? (last.data().createdAt as { toDate: () => Date }).toDate().toISOString()
        : null;
    return {
      entries,
      nextCursor: snap.docs.length > pageSize ? lastCreated : null,
    };
  },
);
