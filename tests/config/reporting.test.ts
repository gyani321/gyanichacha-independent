import { test, expect } from "vitest";
import {
  range,
  filter,
  local,
  due,
  defaults,
  prefsSchema,
  mean,
  points,
  countTime,
} from "../../functions/src/modules/reporting/model";
import {
  mockEmail,
  mailTypes,
  template,
  execute,
} from "../../functions/src/modules/reporting/jobs";
test("completed local periods, leap months and academic boundary", () => {
  expect(range({ period: "monthly" }, "2024-03-11")).toEqual({
    from: "2024-02-01",
    to: "2024-02-29",
    previous: { from: "2024-01-01", to: "2024-01-31" },
  });
  expect(range({ period: "weekly" }, "2024-03-11").from).toBe("2024-03-04");
  expect(range({ period: "year" }, "2024-03-11").from).toBe("2023-04-01");
  expect(range({ period: "year" }, "2024-04-01").from).toBe("2024-04-01");
  expect(range({ period: "month" }, "2024-03-01").from).toBe("2024-02-01");
});
test("rejects malformed, excessive and future ranges and spoofed learner fields", () => {
  expect(filter.safeParse({ from: "2026-02-29" }).success).toBe(false);
  expect(filter.safeParse({ uid: "other" }).success).toBe(false);
  for (const to of ["2026-09-01", "2027-01-01"])
    expect(() => range({ period: "custom", from: "2025-01-01", to }, "2026-12-21")).toThrow();
});
test("reminders use local wall clock and wrapping quiet hours", () => {
  const p = { ...defaults, reminders: "weekly" as const };
  const t = Date.parse("2026-12-21T11:30Z");
  expect(local(t, p.zone)).toEqual({ day: "2026-12-21", clock: "17:00" });
  expect(due(defaults, t)).toBe(false);
  expect(due(p, t)).toBe(true);
  for (const delta of [-1, 3 * 3600000, 86400000]) expect(due(p, t + delta)).toBe(false);
  expect(due({ ...p, quietStart: "16:00", quietEnd: "18:00" }, t)).toBe(false);
  expect(prefsSchema.safeParse({ ...p, zone: "invalid" }).success).toBe(false);
});
test("no score differs from zero and recent samples are bounded", () => {
  expect(mean([])).toBeNull();
  expect(mean([0])).toBe(0);
  expect(points([false, false, true, true, false, false])).toEqual({
    n: 6,
    accuracy: 33.3,
    sample: 5,
    missed: 3,
  });
});
test("study pulse cannot exceed elapsed time or per-call limit", () => {
  expect(countTime(50000, 0, 30)).toBe(0);
  expect(countTime(50000, 48333, 30)).toBe(1);
  expect(countTime(50000, 50000, 30)).toBe(0);
  expect(countTime(90000, 1000, 90)).toBe(45);
});
test("bilingual, generic, preference-linked templates and isolated job gate", async () => {
  for (const locale of ["en", "hi"] as const)
    for (const kind of mailTypes) {
      const m = template(kind, locale);
      expect(m.text).toContain("/" + locale + "/goals");
      expect(m.html).toContain("/" + locale + "/goals");
      expect(m.subject).toEqual(template("account", locale).subject);
      expect(await mockEmail.send(m, "example@example.test", "sample")).toBe("disabled");
    }
  await expect(execute("sample", "weekly", 0, async () => "never")).rejects.toThrow();
});
