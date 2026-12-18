import { expect, test, vi } from "vitest";
import { db } from "../../functions/src/modules/accounts/provisioning";
import { awardEvent } from "../../functions/src/modules/learning/gamification";
import * as policy from "../../functions/src/modules/learning/gamification-config";

test("one bonus per run, distinct learning days, missed days and duplicate events", async () => {
  expect(process.env.FIRESTORE_EMULATOR_HOST).toBe("127.0.0.1:8080");
  expect(process.env.GCLOUD_PROJECT).toBe("demo-gyanichacha");
  const store = db();
  const uid = store.collection("learnerState").doc().id;
  const state = store.doc(`learnerState/${uid}`);
  const clock = vi.spyOn(policy, "learningDayKey");
  const event = (eventKey: string, qualifying = true) =>
    awardEvent({
      eventKey,
      profileId: uid,
      uid,
      reason: "fixture",
      xp: qualifying ? 25 : 0,
      coins: 0,
      qualifying,
      dayXpEligible: qualifying,
    });
  try {
    clock.mockReturnValue("2024-02-25");
    await event("bookmark", false);
    expect(await event("day1")).toMatchObject({ xp: 50, coins: 5 });
    expect((await event("day1")).awarded).toBe(false);
    expect(await event("again")).toMatchObject({ xp: 25, coins: 0 });
    expect((await state.get()).data()).toMatchObject({ learnerDaysCount: 1, currentStreak: 1 });
    for (let i = 1; i < 7; i++) {
      clock.mockReturnValue(policy.addDaysToKey("2024-02-25", i));
      const award = await event("run" + i);
      expect(award.xp).toBe(i === 6 ? 150 : 50);
      if (i === 6) {
        expect(award.coins).toBe(30);
        expect([...award.badges].sort()).toEqual(["consistent-learner", "seven-day-goal"]);
      }
    }
    expect((await event("run6")).awarded).toBe(false);
    expect(await event("same-day")).toMatchObject({ xp: 25, coins: 0, badges: [] });
    clock.mockReturnValue("2024-03-03");
    expect(await event("day8")).toMatchObject({ xp: 50, coins: 5, badges: [] });
    expect((await state.get()).data()).toMatchObject({ currentStreak: 8, learnerDaysCount: 8 });
    clock.mockReturnValue("2024-03-05");
    expect(await event("new-run")).toMatchObject({ xp: 50, coins: 5 });
    expect((await state.get()).data()).toMatchObject({
      currentStreak: 1,
      longestStreak: 8,
      learnerDaysCount: 9,
    });
    expect((await store.doc(`achievements/${uid}_seven-day-goal`).get()).get("sourceEvent")).toBe(
      "run6",
    );
    await state.update({
      currentStreak: 60,
      lastLearningDay: "2024-05-03",
      lastStreakBonusRunStart: "2024-03-05",
    });
    clock.mockReturnValue("2024-05-04");
    expect(await event("day61")).toMatchObject({ xp: 50, coins: 5, badges: [] });
    expect((await state.get()).get("currentStreak")).toBe(61);
  } finally {
    clock.mockRestore();
  }
});
