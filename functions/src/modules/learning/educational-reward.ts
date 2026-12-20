import { db } from "../accounts/provisioning";
import { failedPrecondition } from "../cms/shared";
import { permissionDenied } from "../../utils/errors";
import { academicMatch, accessFor, policyOf, identifier } from "./access";
import { isStudentResourceType } from "./progress-model";
import { languageAllowed, type ResolvedLearner } from "./learning";

// Resolve the exact offer again on every wallet retry. Never charge a changed quote.
export async function educationalReward(
  tx: FirebaseFirestore.Transaction,
  learner: ResolvedLearner,
  id: string,
  expectedVersion?: number,
) {
  const assessment = id.startsWith("assessment:");
  if (!assessment && !id.startsWith("resource:")) throw permissionDenied();
  const contentId = identifier.parse(id.slice(id.indexOf(":") + 1));
  const read = (path: string) => tx.get(db().doc(path));
  const d = await read((assessment ? "assessments/" : "publishedContent/") + contentId);
  if (
    !d.exists ||
    (assessment ? d.get("status") !== "published" : !isStudentResourceType(d.get("type")))
  )
    throw permissionDenied();
  const curriculumId = String(d.get("curriculumId"));
  const c = await read("curricula/" + curriculumId);
  const profile = await read("studentProfiles/" + learner.profileId);
  const lang = d.get("language") ?? null;
  const subjects = c.get("subjectIds");
  if (
    !profile.exists ||
    profile.get("boardId") !== learner.boardId ||
    profile.get("grade") !== learner.grade ||
    (profile.get("streamId") ?? null) !== learner.streamId ||
    !c.exists ||
    c.get("status") === "archived" ||
    c.get("boardId") !== learner.boardId ||
    c.get("grade") !== learner.grade ||
    (c.get("streamId") && c.get("streamId") !== learner.streamId) ||
    !academicMatch(
      learner,
      Array.isArray(subjects) ? subjects : [],
      d.get("subjectId"),
      d.get("streamId"),
    ) ||
    ((!assessment || lang !== null) && !languageAllowed(learner, lang))
  )
    throw permissionDenied();
  if (assessment) {
    // Do not sell a set with withdrawn or superseded questions.
    const refs: unknown = d.get("questions");
    if (!Array.isArray(refs) || !refs.length || refs.length > 50) throw permissionDenied();
    for (const q of refs) {
      const pub = await read("publishedContent/" + q.contentId);
      const rev = await read("contentRevisions/" + q.revisionId);
      if (
        pub.get("revisionId") !== q.revisionId ||
        pub.get("type") !== "question" ||
        rev.get("status") !== "published" ||
        rev.get("contentId") !== q.contentId ||
        rev.get("curriculumId") !== curriculumId ||
        rev.get("subjectId") !== d.get("subjectId")
      )
        throw permissionDenied();
    }
  } else {
    const rev = await read("contentRevisions/" + d.get("revisionId"));
    if (
      rev.get("status") !== "published" ||
      rev.get("contentId") !== contentId ||
      rev.get("curriculumId") !== curriculumId
    )
      throw permissionDenied();
  }
  for (const [field, collection, parent] of [
    ["chapterId", "chapters", "curriculumId"],
    ["topicId", "topics", "chapterId"],
  ] as const) {
    if (!d.get(field)) continue;
    const node = await read(collection + "/" + d.get(field));
    if (!node.exists || node.get("status") === "archived" || node.get(parent) !== d.get(parent))
      throw permissionDenied();
  }
  const offer = await read("accessPolicies/" + id);
  const policy = policyOf(d.get("accessPolicy"));
  if (
    !policy.coins ||
    !offer.exists ||
    offer.get("version") !== expectedVersion ||
    offer.get("accessPolicy.coins") !== policy.coins
  )
    throw failedPrecondition("Reload this offer.");
  const access = accessFor(learner, tx);
  if (d.get("bonusOnly") === true && !(await access.owns("bonus-practice-set")))
    throw permissionDenied();
  if (await access.allows({ contentId, curriculumId, assessment, accessPolicy: policy }))
    throw failedPrecondition("Already accessible.");
  return { id, kind: "educational", coins: policy.coins, curriculumId };
}
