import { describe, expect, test } from "vitest";
import en from "../../messages/en.json";
import hi from "../../messages/hi.json";
import {
  canTransition,
  canTransitionApplication,
  isEditable,
  isImmutable,
} from "../../functions/src/modules/cms/workflow";
import {
  matchesMaterialAsset,
  parseYouTubeVideoId,
  validateQuestion,
  normalizeStatementForHash,
} from "../../functions/src/modules/cms/validate";

test("English and Hindi editorial controls have the same keys and placeholders", () => {
  for (const group of [
    "direct",
    "reportStatus",
    "event",
    "status",
    "feedback",
    "builder",
    "form",
  ] as const) {
    const english: Record<string, string> = en.auth.cms[group];
    const hindi: Record<string, string> = hi.auth.cms[group];
    expect(Object.keys(hindi).sort()).toEqual(Object.keys(english).sort());
    for (const [key, label] of Object.entries(english)) {
      expect(hindi[key]?.trim(), key).toBeTruthy();
      expect(hindi[key]?.match(/\{\w+\}/g)?.sort(), key).toEqual(label.match(/\{\w+\}/g)?.sort());
    }
  }
});

test("publishing checks the asset kind as well as verification", () => {
  expect(matchesMaterialAsset("lesson", null, "image")).toBe(true);
  expect(matchesMaterialAsset("lesson", null, "video")).toBe(false);
  expect(matchesMaterialAsset("video", null, "pdf")).toBe(false);
  expect(matchesMaterialAsset("video", null, "video")).toBe(true);
  expect(matchesMaterialAsset("note", "pdf", "image")).toBe(false);
  expect(matchesMaterialAsset("resource", "image", "pdf")).toBe(false);
  expect(matchesMaterialAsset("resource", "worksheet", "pdf")).toBe(true);
  expect(matchesMaterialAsset("resource", "diagram", "image")).toBe(true);
  expect(matchesMaterialAsset("resource", "formula_sheet", "video")).toBe(false);
  expect(matchesMaterialAsset("question", null, "image")).toBe(false);
});

describe("content workflow transitions", () => {
  test("happy path draft → submitted → under_review → approved → published", () => {
    expect(canTransition("draft", "submitted")).toBe(true);
    expect(canTransition("submitted", "under_review")).toBe(true);
    expect(canTransition("under_review", "approved")).toBe(true);
    expect(canTransition("approved", "published")).toBe(true);
    expect(canTransition("published", "unpublished")).toBe(true);
  });

  test("invalid jumps are rejected", () => {
    for (const from of [
      "draft",
      "submitted",
      "under_review",
      "changes_requested",
      "approved",
    ] as const)
      expect(canTransition(from, "published")).toBe(true);
    expect(canTransition("submitted", "approved")).toBe(false);
    expect(canTransition("approved", "submitted")).toBe(false);
    expect(canTransition("archived", "published")).toBe(false);
    expect(canTransition("archived", "draft")).toBe(true);
    expect(canTransition("changes_requested", "submitted")).toBe(true);
    expect(canTransition("submitted", "draft")).toBe(true);
    expect(canTransition("under_review", "draft")).toBe(true);
    expect(canTransition("changes_requested", "approved")).toBe(false);
  });

  test("authors edit through a draft while published material stays immutable", () => {
    expect(isImmutable("submitted")).toBe(true);
    expect(isImmutable("approved")).toBe(true);
    expect(isImmutable("published")).toBe(true);
    expect(isEditable("draft")).toBe(true);
    expect(isEditable("changes_requested")).toBe(true);
    for (const from of [
      "submitted",
      "under_review",
      "approved",
      "published",
      "unpublished",
      "changes_requested",
    ] as const) {
      expect(isEditable(from)).toBe(true);
      expect(isImmutable(from)).toBe(true);
    }
    expect(isEditable("archived")).toBe(false);
    expect(isImmutable("draft")).toBe(false);
  });

  test("application lifecycle transitions", () => {
    expect(canTransitionApplication("pending", "approved")).toBe(true);
    expect(canTransitionApplication("pending", "under_review")).toBe(true);
    expect(canTransitionApplication("approved", "suspended")).toBe(true);
    expect(canTransitionApplication("suspended", "approved")).toBe(true);
    expect(canTransitionApplication("rejected", "approved")).toBe(false);
    expect(canTransitionApplication("approved", "rejected")).toBe(false);
  });
});

describe("YouTube URL parsing", () => {
  test("accepts watch, short, shorts and live forms", () => {
    expect(parseYouTubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(parseYouTubeVideoId("https://youtu.be/dQw4w9WgXcQ?t=42")).toBe("dQw4w9WgXcQ");
    expect(parseYouTubeVideoId("https://www.youtube.com/shorts/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(parseYouTubeVideoId("https://m.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
  });

  test("rejects embed HTML, foreign hosts, bad schemes and malformed ids", () => {
    expect(
      parseYouTubeVideoId('<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe>'),
    ).toBeNull();
    expect(parseYouTubeVideoId("https://vimeo.com/12345678901")).toBeNull();
    expect(parseYouTubeVideoId("javascript:alert(1)")).toBeNull();
    expect(parseYouTubeVideoId("https://www.youtube.com/watch?v=short")).toBeNull();
    expect(parseYouTubeVideoId("not a url")).toBeNull();
  });
});

describe("question validation", () => {
  const base = { statementEn: "What is 1 + 1?", suggestedMarks: 1 };

  test("single MCQ requires ≥2 options and exactly one valid correct option", () => {
    expect(
      validateQuestion({
        ...base,
        type: "single_mcq",
        options: [{ id: "a", labelEn: "2" }],
        correctOptionIds: ["a"],
      }).length,
    ).toBeGreaterThan(0);
    expect(
      validateQuestion({
        ...base,
        type: "single_mcq",
        options: [
          { id: "a", labelEn: "2" },
          { id: "b", labelEn: "3" },
        ],
        correctOptionIds: ["a"],
      }),
    ).toEqual([]);
  });

  test("multiple MCQ rejects duplicate/unknown correct options", () => {
    const errors = validateQuestion({
      ...base,
      type: "multiple_mcq",
      options: [
        { id: "a", labelEn: "2" },
        { id: "b", labelEn: "3" },
      ],
      correctOptionIds: ["a", "a", "z"],
    });
    expect(errors.length).toBeGreaterThan(0);
  });

  test("duplicate option labels are rejected", () => {
    const errors = validateQuestion({
      ...base,
      type: "single_mcq",
      options: [
        { id: "a", labelEn: "Same" },
        { id: "b", labelEn: "same" },
      ],
      correctOptionIds: ["a"],
    });
    expect(errors.some((e) => /duplicate/i.test(e))).toBe(true);
  });

  test("numerical requires finite answer and non-negative tolerance", () => {
    expect(
      validateQuestion({ ...base, type: "numerical", acceptedNumeric: Number.NaN }),
    ).not.toEqual([]);
    expect(
      validateQuestion({ ...base, type: "numerical", acceptedNumeric: 2, tolerance: -1 }),
    ).not.toEqual([]);
    expect(
      validateQuestion({ ...base, type: "numerical", acceptedNumeric: 2, tolerance: 0.1 }),
    ).toEqual([]);
  });

  test("true/false, fill-blank and essay model answers are enforced", () => {
    expect(validateQuestion({ ...base, type: "true_false" })).not.toEqual([]);
    expect(validateQuestion({ ...base, type: "true_false", correctBoolean: true })).toEqual([]);
    expect(validateQuestion({ ...base, type: "fill_blank", acceptedAnswers: [] })).not.toEqual([]);
    expect(validateQuestion({ ...base, type: "fill_blank", acceptedAnswers: ["2"] })).toEqual([]);
    expect(validateQuestion({ ...base, type: "long_answer", modelAnswer: "short" })).not.toEqual(
      [],
    );
    expect(
      validateQuestion({
        ...base,
        type: "long_answer",
        modelAnswer: "A sufficiently long model answer.",
      }),
    ).toEqual([]);
  });

  test("statement normalization collapses case and whitespace", () => {
    expect(normalizeStatementForHash("  What  IS\n1+1? ")).toBe(
      normalizeStatementForHash("what is 1+1?"),
    );
  });
});
