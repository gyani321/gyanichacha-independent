import { onCall } from "firebase-functions/v2/https";
import { db } from "../accounts/provisioning";
import { hasPermission } from "../admin/permissions";
import { permissionDenied } from "../../utils/errors";
import { loadCmsCaller } from "./shared";

/**
 * CMS operational statistics (Phase 5I.1). Uses Firestore count()
 * aggregations (no full-collection fetches) and only for callers with
 * admin.access or content permissions. No Analytics, no fabricated data.
 */
export const getCmsOverview = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await loadCmsCaller(request);
  const allowed =
    hasPermission(caller.role, "admin.overview") ||
    hasPermission(caller.role, "content.read") ||
    caller.role === "reviewer";
  if (!allowed) {
    throw permissionDenied("CMS overview is not available to this role.");
  }
  const store = db();
  async function count(collection: string, field?: string, value?: string): Promise<number> {
    let query: FirebaseFirestore.Query = store.collection(collection);
    if (field && value) query = query.where(field, "==", value);
    const result = await query.count().get();
    return result.data().count;
  }
  const [
    boards,
    gradeConfigs,
    subjects,
    chapters,
    topics,
    pendingApplications,
    approvedContributors,
    pendingReviews,
    underReview,
    approvedAwaitingPublication,
    published,
    videosDraft,
    notesDraft,
    questionsDraft,
  ] = await Promise.all([
    count("boards"),
    count("gradeConfigs"),
    count("subjects"),
    count("chapters"),
    count("topics"),
    count("contributorApplications", "status", "pending"),
    count("contributorProfiles", "status", "approved"),
    count("contentRevisions", "status", "submitted"),
    count("contentRevisions", "status", "under_review"),
    count("contentRevisions", "status", "approved"),
    count("publishedContent"),
    count("contentRevisions", "type", "video"),
    count("contentRevisions", "type", "note"),
    count("contentRevisions", "type", "question"),
  ]);
  const recentSnap = await store
    .collection("auditLogs")
    .orderBy("createdAt", "desc")
    .limit(10)
    .get();
  return {
    counts: {
      boards,
      gradeConfigs,
      subjects,
      chapters,
      topics,
      pendingApplications,
      approvedContributors,
      pendingReviews: pendingReviews + underReview,
      approvedAwaitingPublication,
      published,
      videos: videosDraft,
      notes: notesDraft,
      questions: questionsDraft,
    },
    recentActivity: recentSnap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const created = data.createdAt as { toDate?: () => Date } | undefined;
      return {
        id: d.id,
        action: data.action ?? null,
        actorUid: data.actorUid ?? null,
        createdAt: created?.toDate ? created.toDate().toISOString() : null,
      };
    }),
  };
});
