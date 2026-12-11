import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit as limitTo,
  orderBy,
  query,
  where,
  type Firestore,
} from "firebase/firestore";
import { DataIntegrityError } from "@/lib/errors";
import { getFirebaseFirestore } from "@/lib/firebase/client";
import { toFirestoreDate } from "@/lib/firebase/serializers";
import {
  boardIdSchema,
  chapterSchema,
  conceptSchema,
  curriculumSchema,
  gradeSchema,
  subjectSchema,
  topicSchema,
} from "@/lib/validation";
import type { BoardId, Grade } from "@/types";
import type {
  BoardDocument,
  Chapter,
  Concept,
  Curriculum,
  Subject,
  Topic,
} from "@/types/curriculum";

/**
 * Typed read access to published curriculum.
 *
 * These are client-safe reads protected by Firestore Security Rules. Service
 * methods validate both inputs and document shape. Draft content is rejected
 * even if a caller somehow supplies its ID.
 */

function isPublicPublished(data: Record<string, unknown>): boolean {
  return data.status === "published" && data.visibility === "public";
}

function parseBoardData(id: string, data: Record<string, unknown>): BoardDocument | null {
  const name = data.name;
  const shortName = data.shortName;
  const isEnabled = data.isEnabled;

  if (typeof name !== "string" || typeof shortName !== "string" || isEnabled !== true) {
    throw new DataIntegrityError("boards", id);
  }

  return {
    id,
    name,
    shortName,
    isEnabled,
    status: "published",
    visibility: "public",
    createdAt: toFirestoreDate(data.createdAt),
    updatedAt: toFirestoreDate(data.updatedAt),
  };
}

export async function getPublishedBoard(
  boardId: BoardId,
  db: Firestore = getFirebaseFirestore(),
): Promise<BoardDocument | null> {
  const parsedId = boardIdSchema.safeParse(boardId);

  if (!parsedId.success) {
    return null;
  }

  const snapshot = await getDoc(doc(db, "boards", boardId));

  if (!snapshot.exists()) {
    return null;
  }

  const data = snapshot.data();

  if (!isPublicPublished(data)) {
    return null;
  }

  return parseBoardData(snapshot.id, data);
}

export async function listPublishedCurricula(
  input: { readonly boardId: BoardId; readonly grade: Grade; readonly academicYear?: string },
  db: Firestore = getFirebaseFirestore(),
): Promise<readonly Curriculum[]> {
  const boardId = boardIdSchema.parse(input.boardId);
  const grade = gradeSchema.parse(input.grade);

  const constraints = [
    where("status", "==", "published"),
    where("visibility", "==", "public"),
    where("boardId", "==", boardId),
    where("grade", "==", grade),
  ];

  if (input.academicYear) {
    constraints.push(where("academicYear", "==", input.academicYear));
  }

  const snapshot = await getDocs(query(collection(db, "curricula"), ...constraints, limitTo(20)));

  return snapshot.docs.map((item) => parseCurriculum(item.id, item.data()));
}

export async function getPublishedCurriculum(
  curriculumId: string,
  db: Firestore = getFirebaseFirestore(),
): Promise<Curriculum | null> {
  const snapshot = await getDoc(doc(db, "curricula", curriculumId));

  if (!snapshot.exists() || !isPublicPublished(snapshot.data())) {
    return null;
  }

  return parseCurriculum(snapshot.id, snapshot.data());
}

export async function listPublishedSubjects(
  boardId: BoardId,
  db: Firestore = getFirebaseFirestore(),
): Promise<readonly Subject[]> {
  const parsedBoardId = boardIdSchema.parse(boardId);
  const snapshot = await getDocs(
    query(
      collection(db, "subjects"),
      where("boardId", "==", parsedBoardId),
      where("status", "==", "published"),
      where("visibility", "==", "public"),
      orderBy("order", "asc"),
      limitTo(50),
    ),
  );

  return snapshot.docs.map((item) => parseSubject(item.id, item.data()));
}

export async function listPublishedChapters(
  curriculumId: string,
  db: Firestore = getFirebaseFirestore(),
): Promise<readonly Chapter[]> {
  const snapshot = await getDocs(
    query(
      collection(db, "chapters"),
      where("curriculumId", "==", curriculumId),
      where("status", "==", "published"),
      where("visibility", "==", "public"),
      orderBy("order", "asc"),
      limitTo(100),
    ),
  );

  return snapshot.docs.map((item) => parseChapter(item.id, item.data()));
}

export async function listPublishedTopics(
  chapterId: string,
  db: Firestore = getFirebaseFirestore(),
): Promise<readonly Topic[]> {
  const snapshot = await getDocs(
    query(
      collection(db, "topics"),
      where("chapterId", "==", chapterId),
      where("status", "==", "published"),
      where("visibility", "==", "public"),
      orderBy("order", "asc"),
      limitTo(100),
    ),
  );

  return snapshot.docs.map((item) => parseTopic(item.id, item.data()));
}

export async function getPublishedTopic(
  topicId: string,
  db: Firestore = getFirebaseFirestore(),
): Promise<Topic | null> {
  const snapshot = await getDoc(doc(db, "topics", topicId));

  if (!snapshot.exists() || !isPublicPublished(snapshot.data())) {
    return null;
  }

  return parseTopic(snapshot.id, snapshot.data());
}

export async function getPublishedConcept(
  conceptId: string,
  db: Firestore = getFirebaseFirestore(),
): Promise<Concept | null> {
  const snapshot = await getDoc(doc(db, "concepts", conceptId));

  if (!snapshot.exists() || !isPublicPublished(snapshot.data())) {
    return null;
  }

  return parseConcept(snapshot.id, snapshot.data());
}

export function parseCurriculum(id: string, data: Record<string, unknown>): Curriculum {
  const parsed = curriculumSchema.safeParse(data);

  if (!parsed.success) {
    throw new DataIntegrityError("curricula", id);
  }

  return {
    id,
    ...parsed.data,
    subjectIds: parsed.data.subjectIds,
    createdAt: toFirestoreDate(data.createdAt),
    updatedAt: toFirestoreDate(data.updatedAt),
  };
}

export function parseSubject(id: string, data: Record<string, unknown>): Subject {
  const parsed = subjectSchema.safeParse(data);

  if (!parsed.success) {
    throw new DataIntegrityError("subjects", id);
  }

  return {
    id,
    ...parsed.data,
    createdAt: toFirestoreDate(data.createdAt),
    updatedAt: toFirestoreDate(data.updatedAt),
  };
}

export function parseChapter(id: string, data: Record<string, unknown>): Chapter {
  const parsed = chapterSchema.safeParse(data);

  if (!parsed.success) {
    throw new DataIntegrityError("chapters", id);
  }

  return {
    id,
    ...parsed.data,
    createdAt: toFirestoreDate(data.createdAt),
    updatedAt: toFirestoreDate(data.updatedAt),
  };
}

export function parseTopic(id: string, data: Record<string, unknown>): Topic {
  const parsed = topicSchema.safeParse(data);

  if (!parsed.success) {
    throw new DataIntegrityError("topics", id);
  }

  return {
    id,
    ...parsed.data,
    conceptIds: parsed.data.conceptIds,
    createdAt: toFirestoreDate(data.createdAt),
    updatedAt: toFirestoreDate(data.updatedAt),
  };
}

export function parseConcept(id: string, data: Record<string, unknown>): Concept {
  const parsed = conceptSchema.safeParse(data);

  if (!parsed.success) {
    throw new DataIntegrityError("concepts", id);
  }

  return {
    id,
    ...parsed.data,
    createdAt: toFirestoreDate(data.createdAt),
    updatedAt: toFirestoreDate(data.updatedAt),
  };
}
