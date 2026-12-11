import { describe, expect, it } from "vitest";
import { FEATURE_STATUS_LABEL_KEY, PLATFORM_FEATURES, type FeatureStatus } from "@/config";

const VALID_STATUSES: readonly FeatureStatus[] = ["available", "inDevelopment", "planned"];

describe("honest feature status", () => {
  it("has a unique id and a known status for every feature", () => {
    const ids = PLATFORM_FEATURES.map((feature) => feature.id);

    expect(new Set(ids).size).toBe(ids.length);

    for (const feature of PLATFORM_FEATURES) {
      expect(VALID_STATUSES).toContain(feature.status);
    }
  });

  it("marks only implemented frontend capabilities as available", () => {
    const available = PLATFORM_FEATURES.filter((feature) => feature.status === "available").map(
      (feature) => feature.id,
    );

    expect(available.sort()).toEqual(["adaptive", "multilingual"]);
  });

  it("keeps the dashboard honest as in-development, not complete", () => {
    const dashboard = PLATFORM_FEATURES.find((feature) => feature.id === "dashboard");

    expect(dashboard?.status).toBe("inDevelopment");
  });

  it.each(["video", "assessments", "progress", "achievements", "rewards", "ai", "parents"])(
    "does not claim %s is available",
    (id) => {
      const feature = PLATFORM_FEATURES.find((item) => item.id === id);

      expect(feature).toBeDefined();
      expect(feature?.status).toBe("planned");
    },
  );

  it("provides a status label key for every status", () => {
    for (const status of VALID_STATUSES) {
      expect(FEATURE_STATUS_LABEL_KEY[status]).toBe(status);
    }
  });
});
