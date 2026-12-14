import { describe, expect, test } from "vitest";
import { createLatestRequestGuard } from "@/components/admin/latest-request-guard";

describe("latest-request guard (F-01 stale-response protection)", () => {
  test("only the newest request may commit", () => {
    const guard = createLatestRequestGuard();
    const first = guard.begin();
    const second = guard.begin();
    expect(second).toBeGreaterThan(first);
    expect(guard.isCurrent(first)).toBe(false);
    expect(guard.isCurrent(second)).toBe(true);
  });

  test("invalidate (unmount) rejects in-flight responses", () => {
    const guard = createLatestRequestGuard();
    const pending = guard.begin();
    guard.invalidate();
    expect(guard.isCurrent(pending)).toBe(false);
  });

  test("a reload supersedes the previous request; stale completions are dropped", async () => {
    const guard = createLatestRequestGuard();
    const committed: string[] = [];

    // Simulated loader: first request resolves late, second resolves early.
    const slow = new Promise<string>((resolve) => setTimeout(() => resolve("stale"), 25));
    const fast = new Promise<string>((resolve) => setTimeout(() => resolve("fresh"), 1));

    const firstId = guard.begin();
    void slow.then((value) => {
      if (guard.isCurrent(firstId)) committed.push(value);
    });
    const secondId = guard.begin();
    await fast.then((value) => {
      if (guard.isCurrent(secondId)) committed.push(value);
    });
    await slow;
    expect(committed).toEqual(["fresh"]);
  });
});
