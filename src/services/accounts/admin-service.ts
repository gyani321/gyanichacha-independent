import { callBackend } from "@/lib/firebase/callable-transport";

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

async function call<TArgs, TResult>(name: string, args: TArgs): Promise<TResult> {
  return callBackend<TArgs, TResult>(name, args);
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

export interface CloudTesterRow {
  readonly uid: string;
  readonly email: string | null;
  readonly emailVerified: boolean;
  readonly disabled: boolean;
  readonly provisioned: boolean;
  readonly role: string | null;
  readonly accountStatus: string | null;
  readonly membership: {
    readonly status: string | null;
    readonly expiresAt: string | null;
    readonly grantedByUid: string | null;
    readonly activeNow: boolean;
  } | null;
}

/** Super-admin only (server-enforced): Auth identities + provisioning + staging membership. */
export async function listCloudTesters(): Promise<{
  testers: readonly CloudTesterRow[];
  truncated: boolean;
}> {
  return call("listCloudTesters", {});
}

export async function grantCloudTester(input: {
  uid: string;
  days: number;
  adultConfirmed: true;
}): Promise<{ uid: string; expiresAt: string }> {
  return call("grantCloudTester", input);
}

export async function revokeCloudTester(uid: string): Promise<{ uid: string; revoked: boolean }> {
  return call("revokeCloudTester", { uid });
}
