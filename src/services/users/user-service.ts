import { doc, getDoc, type Firestore } from "firebase/firestore";
import { DataIntegrityError } from "@/lib/errors";
import { getFirebaseFirestore } from "@/lib/firebase/client";
import { toFirestoreDate } from "@/lib/firebase/serializers";
import { parentLinkSchema, studentProfileSchema, userDocumentSchema } from "@/lib/validation";
import type { ParentLink, StudentProfile, UserDocument } from "@/types/user";

/**
 * Safe account and profile reads.
 *
 * There are intentionally no unrestricted update methods. XP, coins, roles,
 * consent and relationship changes are server-authoritative.
 */

export async function getOwnUserDocument(
  uid: string,
  db: Firestore = getFirebaseFirestore(),
): Promise<UserDocument | null> {
  const snapshot = await getDoc(doc(db, "users", uid));

  if (!snapshot.exists()) {
    return null;
  }

  const data = snapshot.data();
  const parsed = userDocumentSchema.safeParse(data);

  if (!parsed.success) {
    throw new DataIntegrityError("users", snapshot.id);
  }

  return {
    ...parsed.data,
    createdAt: toFirestoreDate(data.createdAt),
    updatedAt: toFirestoreDate(data.updatedAt),
  };
}

export async function getOwnStudentProfile(
  uid: string,
  db: Firestore = getFirebaseFirestore(),
): Promise<StudentProfile | null> {
  const snapshot = await getDoc(doc(db, "studentProfiles", uid));

  if (!snapshot.exists()) {
    return null;
  }

  return parseStudentProfile(snapshot.id, snapshot.data());
}

export async function getParentLink(
  parentUid: string,
  studentUid: string,
  db: Firestore = getFirebaseFirestore(),
): Promise<ParentLink | null> {
  const linkId = `${parentUid}_${studentUid}`;
  const snapshot = await getDoc(doc(db, "parentLinks", linkId));

  if (!snapshot.exists()) {
    return null;
  }

  const data = snapshot.data();
  const parsed = parentLinkSchema.safeParse(data);

  if (!parsed.success) {
    throw new DataIntegrityError("parentLinks", snapshot.id);
  }

  return {
    id: snapshot.id,
    ...parsed.data,
    createdAt: toFirestoreDate(data.createdAt),
    updatedAt: toFirestoreDate(data.updatedAt),
  };
}

/**
 * Read a linked student's profile. Firestore Rules enforce the active parent
 * relationship; this function only performs the typed read.
 */
export async function getLinkedStudentProfile(
  parentUid: string,
  studentUid: string,
  db: Firestore = getFirebaseFirestore(),
): Promise<StudentProfile | null> {
  const link = await getParentLink(parentUid, studentUid, db);

  if (!link || link.status !== "active" || link.studentUid !== studentUid) {
    return null;
  }

  const snapshot = await getDoc(doc(db, "studentProfiles", studentUid));

  if (!snapshot.exists()) {
    return null;
  }

  return parseStudentProfile(snapshot.id, snapshot.data());
}

export function parseStudentProfile(id: string, data: Record<string, unknown>): StudentProfile {
  const parsed = studentProfileSchema.safeParse(data);

  if (!parsed.success) {
    throw new DataIntegrityError("studentProfiles", id);
  }

  return {
    ...parsed.data,
    assignedTeacherIds: parsed.data.assignedTeacherIds,
    createdAt: toFirestoreDate(data.createdAt),
    updatedAt: toFirestoreDate(data.updatedAt),
  };
}
