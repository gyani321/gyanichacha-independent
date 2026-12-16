import { describe, expect, test } from "vitest";
import {
  aggregateProgress,
  effectiveResourceState,
  isRequiredResourceType,
  isStudentResourceType,
  topicProgress,
} from "../../functions/src/modules/learning/progress-model";

describe("Phase 6 progress model", () => {
  test("resource type classification: lessons/videos required, notes optional, questions excluded", () => {
    expect(isRequiredResourceType("lesson")).toBe(true);
    expect(isRequiredResourceType("video")).toBe(true);
    expect(isRequiredResourceType("note")).toBe(false);
    expect(isRequiredResourceType("resource")).toBe(false);
    expect(isStudentResourceType("note")).toBe(true);
    expect(isStudentResourceType("resource")).toBe(true);
    expect(isStudentResourceType("question")).toBe(false);
    expect(isStudentResourceType("question_set")).toBe(false);
    expect(isStudentResourceType("bogus")).toBe(false);
    expect(isStudentResourceType(null)).toBe(false);
  });

  test("empty topic is never complete; partial completion aggregates upward", () => {
    const empty = topicProgress({ requiredResources: [], progressByContentId: new Map() });
    expect(empty).toEqual({ state: "not_started", completed: 0, total: 0 });

    const one = topicProgress({
      requiredResources: [{ contentId: "c1", revisionId: "r1" }],
      progressByContentId: new Map([["c1", { state: "completed", completedRevisionId: "r1" }]]),
    });
    expect(one.state).toBe("completed");

    const agg = aggregateProgress([empty, one]);
    expect(agg).toMatchObject({ completed: 1, total: 1, percent: 100, state: "completed" });
    expect(aggregateProgress([]).percent).toBeNull();
    expect(aggregateProgress([empty]).state).toBe("not_started");
  });

  test("completion against a superseded revision requires re-completion", () => {
    expect(effectiveResourceState({ state: "completed", completedRevisionId: "r1" }, "r1")).toBe(
      "completed",
    );
    expect(effectiveResourceState({ state: "completed", completedRevisionId: "r1" }, "r2")).toBe(
      "in_progress",
    );
    expect(effectiveResourceState(undefined, "r1")).toBe("not_started");
    const t = topicProgress({
      requiredResources: [{ contentId: "c1", revisionId: "r2" }],
      progressByContentId: new Map([["c1", { state: "completed", completedRevisionId: "r1" }]]),
    });
    expect(t).toMatchObject({ state: "in_progress", completed: 0, total: 1 });
  });
});
