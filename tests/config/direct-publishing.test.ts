import { expect, test } from "vitest";
import {
  effectiveStatus,
  covered,
  decodedBlocks,
} from "../../functions/src/modules/cms/publishing";
import { attemptRules } from "../../functions/src/modules/learning/assessment-editor";
import {
  PUBLIC_CALLABLES,
  SPARK_ALLOWED_CALLABLES,
  STORAGE_DEPENDENT_CALLABLES,
} from "@/server/backend-guard";

test("published snapshots do not confer current visibility", () => {
  const row = { revisionId: "r1", status: "published" };
  expect(effectiveStatus(row, "r1", {})).toBe("published");
  for (const live of ["r2", null]) expect(effectiveStatus(row, live, {})).toBe("unpublished");
  expect(effectiveStatus(row, null, { archivedRevisionId: "r1" })).toBe("archived");
  expect(row.status).toBe("published");
});
test("all scope fields must match in a single assignment", () => {
  const scope = { boardId: "b", grade: 6, subjectId: "math", curriculumId: "c" };
  expect(covered([scope], scope)).toBe(true);
  for (const change of [
    { boardId: "x" },
    { grade: 7 },
    { subjectId: "english" },
    { subjectId: null },
    { curriculumId: "x" },
  ])
    expect(covered([scope], { ...scope, ...change })).toBe(false);
  expect(
    covered(
      [
        { ...scope, grade: 7 },
        { ...scope, subjectId: "science" },
      ],
      scope,
    ),
  ).toBe(false);
});
test("read old and Firestore-safe table representations", () => {
  const rows = [
    ["1", "2"],
    ["3", "4"],
  ];
  for (const data of [rows, rows.map((cells) => ({ cells }))])
    expect(decodedBlocks([{ type: "table", rows: data }])).toEqual([{ type: "table", rows }]);
});
test("snapshot rules precede legacy defaults and current results policy", () => {
  const old = { resultsMode: "score_only", passPercent: 75, negativePerWrong: 1 };
  const current = { resultsMode: "full", passPercent: 50, negativePerWrong: 0 };
  expect(attemptRules({ gradingRules: old }, current)).toEqual(old);
  expect(attemptRules({}, { ...current, initialRules: old })).toEqual(old);
  expect(attemptRules({}, current)).toEqual(current);
});
test("all publishing and moderation controls require authenticated transport", () => {
  for (const name of [
    "getPublishingAccess",
    "setPublishingAccess",
    "manageAssessment",
    "reportContent",
    "contentModeration",
  ]) {
    expect(PUBLIC_CALLABLES.has(name)).toBe(false);
    expect(SPARK_ALLOWED_CALLABLES.has(name)).toBe(true);
    expect(STORAGE_DEPENDENT_CALLABLES.has(name)).toBe(false);
  }
});
