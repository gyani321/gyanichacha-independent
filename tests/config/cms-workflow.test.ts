import { describe, expect, test } from "vitest";
import {
  canTransition,
  canTransitionApplication,
  isEditable,
  isImmutable,
} from "../../functions/src/modules/cms/workflow";
import {
  parseYouTubeVideoId,
  validateQuestion,
  normalizeStatementForHash,
} from "../../functions/src/modules/cms/validate";

describe("content workflow transitions", () => {
  test("happy path draft → submitted → under_review → approved → published", () => {
    expect(canTransition("draft", "submitted")).toBe(true);
    expect(canTransition("submitted", "under_review")).toBe(true);
    expect(canTransition("under_review", "approved")).toBe(true);
    expect(canTransition("approved", "published")).toBe(true);
    expect(canTransition("published", "unpublished")).toBe(true);
  });

  test("invalid jumps are rejected", () => {
    expect(canTransition("draft", "published")).toBe(false);
    expect(canTransition("submitted", "approved")).toBe(false);
    expect(canTransition("approved", "submitted")).toBe(false);
    expect(canTransition("archived", "published")).toBe(false);
    expect(canTransition("archived","draft")).toBe(true);
    expect(canTransition("changes_requested","submitted")).toBe(true);
    expect(canTransition("submitted","draft")).toBe(true);
    expect(canTransition("under_review","draft")).toBe(true);
    expect(canTransition("changes_requested", "approved")).toBe(false);
  });

  test("submitted/approved/published revisions are immutable; draft/changes-requested editable", () => {
    expect(isImmutable("submitted")).toBe(true);
    expect(isImmutable("approved")).toBe(true);
    expect(isImmutable("published")).toBe(true);
    expect(isEditable("draft")).toBe(true);
    expect(isEditable("changes_requested")).toBe(true);
    expect(isEditable("approved")).toBe(false);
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
