import { httpsCallable } from "firebase/functions";
import { getFirebaseAuth, getFirebaseFunctions } from "@/lib/firebase/client";

/**
 * Client wrappers for administrative callables (Phase 5A). All authorization
 * is enforced server-side; these helpers only transport the signed-in user's
 * token. No role/permission decisions are made or trusted client-side.
 */

export interface AdminContext {
  readonly uid: string;
  readonly role: string;
  readonly permissions: readonly string[];
  readonly isSuperAdmin: boolean;
}

export interface AdminOverview {
  readonly synthetic: boolean;
  readonly counts: {
    readonly learners: number;
    readonly parents: number;
    readonly administrators: number;
    readonly boards: number;
    readonly curricula: number;
    readonly publishedCurricula: number;
    readonly pendingReviews: number;
  };
  readonly recentActivity: readonly {
    readonly id: string;
    readonly action: string;
    readonly actorUid: string | null;
    readonly createdAt: string | null;
  }[];
}

export interface AdminUserRow {
  readonly uid: string;
  readonly displayName: string | null;
  readonly role: string | null;
  readonly accountKind: string | null;
  readonly accountStatus: string | null;
  readonly emailVerified: boolean;
  readonly createdAt: string | null;
}

export interface AdminAuditEntry {
  readonly id: string;
  readonly action: string;
  readonly actorUid: string | null;
  readonly subjectUid: string | null;
  readonly source: string | null;
  readonly createdAt: string | null;
}

async function refreshIdToken(): Promise<void> {
  await getFirebaseAuth()
    .currentUser?.getIdToken(true)
    .catch(() => undefined);
}

async function call<TArgs, TResult>(name: string, args: TArgs): Promise<TResult> {
  await refreshIdToken();
  const fn = httpsCallable<TArgs, TResult>(getFirebaseFunctions(), name);
  return (await fn(args)).data;
}

export async function getAdminContext(): Promise<AdminContext> {
  return call("getAdminContext", {});
}

export async function getAdminOverview(): Promise<AdminOverview> {
  return call("getAdminOverview", {});
}

export async function listAdminUsers(input: {
  role?: string;
  status?: string;
  limit?: number;
  cursor?: string;
}): Promise<{ users: readonly AdminUserRow[]; nextCursor: string | null }> {
  return call("listAdminUsers", input);
}

export async function listAdminAuditLogs(input: {
  limit?: number;
  cursor?: string;
}): Promise<{ entries: readonly AdminAuditEntry[]; nextCursor: string | null }> {
  return call("listAdminAuditLogs", input);
}
