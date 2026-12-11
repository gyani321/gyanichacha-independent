import type { BoardId, Grade, LanguageCode, UserRole } from "../../src/types";

/**
 * Deterministic synthetic seed data for the local Firebase Emulator Suite.
 *
 * Everything here is fictional and exists only to exercise rules, services and
 * emulator tests. It is not curriculum-verified and must never be presented as
 * real educational content or imported into a production project.
 */

export const SEED_CREATED_AT = new Date("2026-04-01T00:00:00.000Z");
export const SEED_UPDATED_AT = new Date("2026-04-02T00:00:00.000Z");
export const DEMO_PASSWORD = "DemoPass123!";
export const CURRICULUM_VERSION = "2026.1-demo";
export const ACADEMIC_YEAR = "2026-2027";

export interface SeedUser {
  readonly uid: string;
  readonly email: string;
  readonly displayName: string;
  readonly role: UserRole;
  readonly interfaceLanguage: LanguageCode;
  readonly contentLanguage: LanguageCode;
}

export const SEED_USERS: readonly SeedUser[] = [
  {
    uid: "demo_admin_001",
    email: "admin@example.test",
    displayName: "Demo Administrator",
    role: "admin",
    interfaceLanguage: "en",
    contentLanguage: "en",
  },
  {
    uid: "demo_student_001",
    email: "student@example.test",
    displayName: "Demo Student",
    role: "student",
    interfaceLanguage: "en",
    contentLanguage: "hi",
  },
  {
    uid: "demo_student_002",
    email: "student2@example.test",
    displayName: "Demo Student Two",
    role: "student",
    interfaceLanguage: "en",
    contentLanguage: "en",
  },
  {
    uid: "demo_parent_001",
    email: "parent@example.test",
    displayName: "Demo Parent",
    role: "parent",
    interfaceLanguage: "en",
    contentLanguage: "en",
  },
  {
    uid: "demo_parent_002",
    email: "unlinked.parent@example.test",
    displayName: "Unlinked Parent",
    role: "parent",
    interfaceLanguage: "en",
    contentLanguage: "en",
  },
  {
    uid: "demo_teacher_001",
    email: "teacher@example.test",
    displayName: "Demo Teacher",
    role: "teacher",
    interfaceLanguage: "en",
    contentLanguage: "en",
  },
];

export interface SeedDocument {
  readonly collection: string;
  readonly id: string;
  readonly data: Readonly<Record<string, unknown>>;
}

const BOARD_ID: BoardId = "cbse";

const SUBJECTS = [
  {
    id: "cbse-mathematics",
    key: "mathematics",
    name: { en: "Mathematics", hi: "गणित" },
    order: 1,
  },
  {
    id: "cbse-science",
    key: "science",
    name: { en: "Science", hi: "विज्ञान" },
    order: 2,
  },
] as const;

type SubjectKey = (typeof SUBJECTS)[number]["key"];

const CHAPTER_BLUEPRINT: Record<
  Grade,
  Record<SubjectKey, readonly { en: string; hi: string }[]>
> = {
  1: { mathematics: [], science: [] },
  2: { mathematics: [], science: [] },
  3: { mathematics: [], science: [] },
  4: { mathematics: [], science: [] },
  5: { mathematics: [], science: [] },
  6: {
    mathematics: [
      { en: "Knowing Our Numbers", hi: "संख्याओं को जानना" },
      { en: "Fractions", hi: "भिन्न" },
    ],
    science: [
      { en: "Food and Nutrition", hi: "भोजन और पोषण" },
      { en: "Materials and Their Properties", hi: "पदार्थ और उनके गुण" },
    ],
  },
  7: {
    mathematics: [
      { en: "Integers", hi: "पूर्णांक" },
      { en: "Simple Equations", hi: "सरल समीकरण" },
    ],
    science: [
      { en: "Nutrition in Plants", hi: "पौधों में पोषण" },
      { en: "Heat", hi: "ऊष्मा" },
    ],
  },
  8: {
    mathematics: [
      { en: "Rational Numbers", hi: "परिमेय संख्याएँ" },
      { en: "Linear Equations", hi: "रैखिक समीकरण" },
    ],
    science: [
      { en: "Crop Production", hi: "फसल उत्पादन" },
      { en: "Force and Pressure", hi: "बल और दाब" },
    ],
  },
  9: { mathematics: [], science: [] },
  10: { mathematics: [], science: [] },
  11: { mathematics: [], science: [] },
  12: { mathematics: [], science: [] },
};

const CONCEPTS = [
  {
    id: "concept-number-sense",
    subjectId: "cbse-mathematics",
    title: { en: "Number sense", hi: "संख्यात्मक समझ" },
    description: {
      en: "Development sample: place value, ordering and operations with numbers.",
      hi: "विकास नमूना: स्थानीय मान, क्रम और संख्याओं पर संक्रियाएँ।",
    },
  },
  {
    id: "concept-equations",
    subjectId: "cbse-mathematics",
    title: { en: "Equations and balance", hi: "समीकरण और संतुलन" },
    description: {
      en: "Development sample: representing unknown values and keeping both sides balanced.",
      hi: "विकास नमूना: अज्ञात मानों को दर्शाना और दोनों पक्षों को संतुलित रखना।",
    },
  },
  {
    id: "concept-living-world",
    subjectId: "cbse-science",
    title: { en: "Living world", hi: "जीवित जगत" },
    description: {
      en: "Development sample: organisms, nutrition and life processes.",
      hi: "विकास नमूना: जीव, पोषण और जीवन प्रक्रियाएँ।",
    },
  },
  {
    id: "concept-matter-energy",
    subjectId: "cbse-science",
    title: { en: "Matter and energy", hi: "पदार्थ और ऊर्जा" },
    description: {
      en: "Development sample: materials, heat, force and physical change.",
      hi: "विकास नमूना: पदार्थ, ऊष्मा, बल और भौतिक परिवर्तन।",
    },
  },
] as const;

function localizedText(en: string, hi: string): { en: string; hi: string } {
  return { en, hi };
}

function curriculumId(grade: Grade, subjectKey: SubjectKey): string {
  return `cbse-${ACADEMIC_YEAR}-class-${grade}-${subjectKey}`;
}

function chapterId(grade: Grade, subjectKey: SubjectKey, chapterNumber: number): string {
  return `${curriculumId(grade, subjectKey)}-chapter-${chapterNumber}`;
}

function topicId(
  grade: Grade,
  subjectKey: SubjectKey,
  chapterNumber: number,
  topicNumber: number,
): string {
  return `${chapterId(grade, subjectKey, chapterNumber)}-topic-${topicNumber}`;
}

function conceptIdsFor(subjectKey: SubjectKey): readonly string[] {
  return subjectKey === "mathematics"
    ? ["concept-number-sense", "concept-equations"]
    : ["concept-living-world", "concept-matter-energy"];
}

export function buildSeedDocuments(): readonly SeedDocument[] {
  const documents: SeedDocument[] = [
    {
      collection: "boards",
      id: BOARD_ID,
      data: {
        name: "Central Board of Secondary Education",
        shortName: "CBSE",
        isEnabled: true,
        status: "published",
        visibility: "public",
        createdAt: SEED_CREATED_AT,
        updatedAt: SEED_UPDATED_AT,
      },
    },
    ...SUBJECTS.map<SeedDocument>((subject) => ({
      collection: "subjects",
      id: subject.id,
      data: {
        boardId: BOARD_ID,
        name: subject.name,
        slug: subject.key,
        order: subject.order,
        status: "published",
        visibility: "public",
        createdAt: SEED_CREATED_AT,
        updatedAt: SEED_UPDATED_AT,
      },
    })),
    ...CONCEPTS.map<SeedDocument>((concept) => ({
      collection: "concepts",
      id: concept.id,
      data: {
        subjectId: concept.subjectId,
        title: concept.title,
        description: concept.description,
        status: "published",
        visibility: "public",
        createdAt: SEED_CREATED_AT,
        updatedAt: SEED_UPDATED_AT,
      },
    })),
  ];

  for (const grade of [6, 7, 8] as const) {
    for (const subject of SUBJECTS) {
      const curriculumDocId = curriculumId(grade, subject.key);
      const chapterTitles = CHAPTER_BLUEPRINT[grade][subject.key];

      documents.push({
        collection: "curricula",
        id: curriculumDocId,
        data: {
          boardId: BOARD_ID,
          academicYear: ACADEMIC_YEAR,
          grade,
          version: CURRICULUM_VERSION,
          title: localizedText(
            `CBSE Class ${grade} ${subject.name.en}`,
            `CBSE कक्षा ${grade} ${subject.name.hi}`,
          ),
          description: localizedText(
            `Development-only sample curriculum for CBSE Class ${grade} ${subject.name.en}. Not curriculum-verified.`,
            `केवल विकास के लिए नमूना पाठ्यक्रम: CBSE कक्षा ${grade} ${subject.name.hi}। पाठ्यक्रम-सत्यापित नहीं।`,
          ),
          status: "published",
          visibility: "public",
          subjectIds: SUBJECTS.map((item) => item.id),
          createdAt: SEED_CREATED_AT,
          updatedAt: SEED_UPDATED_AT,
        },
      });

      chapterTitles.forEach((chapterTitle, chapterIndex) => {
        const chapterDocId = chapterId(grade, subject.key, chapterIndex + 1);

        documents.push({
          collection: "chapters",
          id: chapterDocId,
          data: {
            curriculumId: curriculumDocId,
            boardId: BOARD_ID,
            grade,
            subjectId: subject.id,
            order: chapterIndex + 1,
            title: chapterTitle,
            description: localizedText(
              `Development sample chapter: ${chapterTitle.en}.`,
              `विकास नमूना अध्याय: ${chapterTitle.hi}।`,
            ),
            status: "published",
            visibility: "public",
            estimatedMinutes: 45 + chapterIndex * 15,
            createdAt: SEED_CREATED_AT,
            updatedAt: SEED_UPDATED_AT,
          },
        });

        for (let topicNumber = 1; topicNumber <= 2; topicNumber += 1) {
          const topicDocId = topicId(grade, subject.key, chapterIndex + 1, topicNumber);
          const suffix = topicNumber === 1 ? "Foundations" : "Practice";
          const hindiSuffix = topicNumber === 1 ? "आधार" : "अभ्यास";

          documents.push({
            collection: "topics",
            id: topicDocId,
            data: {
              curriculumId: curriculumDocId,
              chapterId: chapterDocId,
              boardId: BOARD_ID,
              grade,
              subjectId: subject.id,
              order: topicNumber,
              title: localizedText(
                `${chapterTitle.en} — ${suffix}`,
                `${chapterTitle.hi} — ${hindiSuffix}`,
              ),
              description: localizedText(
                `${suffix} sample topic for ${chapterTitle.en}. Development-only content.`,
                `${chapterTitle.hi} के लिए ${hindiSuffix} नमूना विषय। केवल विकास सामग्री।`,
              ),
              conceptIds: conceptIdsFor(subject.key),
              status: "published",
              visibility: "public",
              estimatedMinutes: 20 + topicNumber * 5,
              difficulty:
                topicNumber === 1 ? "foundation" : topicNumber === 2 ? "intermediate" : "advanced",
              curriculumVersion: CURRICULUM_VERSION,
              createdAt: SEED_CREATED_AT,
              updatedAt: SEED_UPDATED_AT,
            },
          });
        }
      });
    }
  }

  const firstTopicId = topicId(6, "mathematics", 1, 1);

  documents.push(
    {
      collection: "curricula",
      id: "cbse-2026-2027-class-6-draft",
      data: {
        boardId: BOARD_ID,
        academicYear: ACADEMIC_YEAR,
        grade: 6,
        version: "2026.1-draft",
        title: localizedText("CBSE Class 6 Draft Sample", "CBSE कक्षा 6 ड्राफ्ट नमूना"),
        description: localizedText(
          "Private draft used to verify that unpublished curriculum is not publicly readable.",
          "निजी ड्राफ्ट: यह जाँचने के लिए कि अप्रकाशित पाठ्यक्रम सार्वजनिक रूप से पढ़ा नहीं जा सकता।",
        ),
        status: "draft",
        visibility: "private",
        subjectIds: ["cbse-mathematics"],
        createdAt: SEED_CREATED_AT,
        updatedAt: SEED_UPDATED_AT,
      },
    },
    {
      collection: "questions",
      id: "demo-question-001",
      data: {
        topicId: firstTopicId,
        type: "single_choice",
        prompt: localizedText(
          "Development sample: which number is greater than 99?",
          "विकास नमूना: कौन-सी संख्या 99 से बड़ी है?",
        ),
        options: [
          { id: "a", text: localizedText("98", "98") },
          { id: "b", text: localizedText("100", "100") },
          { id: "c", text: localizedText("99", "99") },
        ],
        difficulty: "foundation",
        status: "published",
        visibility: "public",
        createdAt: SEED_CREATED_AT,
        updatedAt: SEED_UPDATED_AT,
      },
    },
    {
      collection: "questionKeys",
      id: "demo-question-001",
      data: {
        questionId: "demo-question-001",
        correctOptionIds: ["b"],
        explanation: localizedText(
          "100 is greater than 99. Development sample only.",
          "100, 99 से बड़ा है। केवल विकास नमूना।",
        ),
        updatedAt: SEED_UPDATED_AT,
      },
    },
    {
      collection: "quizzes",
      id: "demo-quiz-001",
      data: {
        topicId: firstTopicId,
        title: localizedText("Development sample quiz", "विकास नमूना प्रश्नोत्तरी"),
        questionIds: ["demo-question-001"],
        passingScore: 1,
        status: "published",
        visibility: "public",
        createdAt: SEED_CREATED_AT,
        updatedAt: SEED_UPDATED_AT,
      },
    },
  );

  for (const user of SEED_USERS) {
    documents.push({
      collection: "users",
      id: user.uid,
      data: {
        uid: user.uid,
        role: user.role,
        accountStatus: "active",
        displayName: user.displayName,
        email: user.email,
        interfaceLanguage: user.interfaceLanguage,
        contentLanguage: user.contentLanguage,
        createdAt: SEED_CREATED_AT,
        updatedAt: SEED_UPDATED_AT,
      },
    });
  }

  documents.push(
    {
      collection: "studentProfiles",
      id: "demo_student_001",
      data: {
        uid: "demo_student_001",
        boardId: BOARD_ID,
        grade: 6,
        academicYear: ACADEMIC_YEAR,
        interfaceLanguage: "en",
        contentLanguage: "hi",
        xpTotal: 120,
        coinBalance: 25,
        level: 2,
        streakDays: 3,
        displayName: "Demo Student",
        assignedTeacherIds: ["demo_teacher_001"],
        createdAt: SEED_CREATED_AT,
        updatedAt: SEED_UPDATED_AT,
      },
    },
    {
      collection: "studentProfiles",
      id: "demo_student_002",
      data: {
        uid: "demo_student_002",
        boardId: BOARD_ID,
        grade: 7,
        academicYear: ACADEMIC_YEAR,
        interfaceLanguage: "en",
        contentLanguage: "en",
        xpTotal: 0,
        coinBalance: 0,
        level: 1,
        streakDays: 0,
        displayName: "Demo Student Two",
        assignedTeacherIds: [],
        createdAt: SEED_CREATED_AT,
        updatedAt: SEED_UPDATED_AT,
      },
    },
    {
      collection: "parentLinks",
      id: "demo_parent_001_demo_student_001",
      data: {
        parentUid: "demo_parent_001",
        studentUid: "demo_student_001",
        status: "active",
        consentId: "consent_demo_student_001",
        createdAt: SEED_CREATED_AT,
        updatedAt: SEED_UPDATED_AT,
      },
    },
    {
      collection: "consents",
      id: "consent_demo_student_001",
      data: {
        subjectUid: "demo_student_001",
        guardianUid: "demo_parent_001",
        consentType: "platform_use",
        status: "granted",
        version: "1.0",
        policyVersion: "2026-01",
        grantedAt: SEED_CREATED_AT,
        withdrawnAt: null,
        expiresAt: null,
        createdAt: SEED_CREATED_AT,
        updatedAt: SEED_UPDATED_AT,
      },
    },
    {
      collection: "entitlements",
      id: "demo_student_001",
      data: {
        status: "active",
        source: "admin_grant",
        sourceId: "seed",
        features: ["premium_content", "ai_tutor_preview"],
        startsAt: SEED_CREATED_AT,
        expiresAt: new Date("2027-03-31T00:00:00.000Z"),
        updatedAt: SEED_UPDATED_AT,
      },
    },
    {
      collection: "leaderboards",
      id: "leaderboard_demo_weekly_cbse_6",
      data: {
        scope: "cbse-class-6",
        period: "2027-W01",
        status: "published",
        isPublic: true,
        entries: [
          { rank: 1, anonymousId: "learner-alpha", score: 940 },
          { rank: 2, anonymousId: "learner-beta", score: 880 },
          { rank: 3, anonymousId: "learner-gamma", score: 810 },
        ],
        createdAt: SEED_CREATED_AT,
        updatedAt: SEED_UPDATED_AT,
      },
    },
    {
      collection: "rewardCatalog",
      id: "reward_demo_avatar",
      data: {
        title: localizedText("Development avatar", "विकास अवतार"),
        costCoins: 50,
        isActive: true,
        status: "published",
        visibility: "public",
        createdAt: SEED_CREATED_AT,
        updatedAt: SEED_UPDATED_AT,
      },
    },
    {
      collection: "xpEvents",
      id: "xp_demo_001",
      data: {
        uid: "demo_student_001",
        amount: 120,
        reason: "seed",
        createdAt: SEED_CREATED_AT,
      },
    },
    {
      collection: "coinTransactions",
      id: "coin_demo_001",
      data: {
        uid: "demo_student_001",
        amount: 25,
        type: "credit",
        reason: "seed",
        createdAt: SEED_CREATED_AT,
      },
    },
    {
      collection: "notifications",
      id: "notification_demo_student_001",
      data: {
        uid: "demo_student_001",
        title: localizedText("Welcome to the demo", "डेमो में स्वागत है"),
        body: localizedText(
          "This synthetic notification exists for emulator testing only.",
          "यह कृत्रिम सूचना केवल एमुलेटर परीक्षण के लिए है।",
        ),
        readAt: null,
        createdAt: SEED_CREATED_AT,
        updatedAt: SEED_UPDATED_AT,
      },
    },
    {
      collection: "platformSettings",
      id: "curriculum",
      data: {
        isPublic: true,
        publicationPolicy: "review-required",
        minReviewers: 1,
        updatedAt: SEED_UPDATED_AT,
      },
    },
    {
      collection: "auditLogs",
      id: "audit_demo_seed",
      data: {
        actorUid: "demo_admin_001",
        action: "seed.emulator",
        targetType: "system",
        targetId: "demo-gyanichacha",
        createdAt: SEED_CREATED_AT,
      },
    },
  );

  return documents;
}

export const SEEDED_COLLECTIONS = [
  "boards",
  "curricula",
  "subjects",
  "concepts",
  "chapters",
  "topics",
  "questions",
  "questionKeys",
  "quizzes",
  "users",
  "studentProfiles",
  "parentLinks",
  "consents",
  "entitlements",
  "leaderboards",
  "rewardCatalog",
  "xpEvents",
  "coinTransactions",
  "notifications",
  "platformSettings",
  "auditLogs",
] as const;
