import { FieldValue } from "firebase-admin/firestore";
import { db, writeAudit } from "../accounts/provisioning";
import {
  addDaysToKey,
  COIN_RULES,
  DAILY_GOAL_XP,
  evaluateBadges,
  learningDayKey,
  levelForXp,
  XP_RULES,
  type BadgeCounters,
} from "./gamification-config";
import { isRequiredResourceType } from "./progress-model";

/**
 * Authoritative gamification engine (Phase 7). All XP/coin movement happens
 * here, server-side, in transactions keyed by deterministic event IDs:
 * `xpEvents/{profileId}_{eventKey}` is created at most once, so retries,
 * refreshes, and concurrent duplicate calls can never double-award.
 * Counters live on `learnerState/{profileId}` and are mirrored in totals
 * onto `studentProfiles/{profileId}` (existing dashboard fields).
 * Client-supplied balances are never read.
 */

type Doc = Record<string, unknown>;

function num(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}
function str(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

export interface AwardEventInput {
  readonly profileId: string;
  readonly uid: string;
  readonly eventKey: string;
  readonly xp: number;
  readonly coins: number;
  readonly reason: string;
  readonly relatedId?: string | null;
  readonly counterIncrements?: Partial<Record<keyof BadgeCounters | "topicsCompleted" | "correctAnswers", number>>;
  /** Recomputed distinct-subject count (overrides increment semantics). */
  readonly distinctSubjectsCompleted?: number;
  /** Counts as a qualifying learning day for streaks/goals. */
  readonly qualifying?: boolean;
  /** XP counts toward the daily-goal threshold. */
  readonly dayXpEligible?: boolean;
  /** Quiz XP amount counted against the daily quiz cap (learnerDays.quizXp). */
  readonly quizXp?: number;
  /** Academic scope stamped onto learnerState for leaderboard queries. */
  readonly boardId?: string;
  readonly grade?: number;
  readonly streamId?: string | null;
}

export interface AwardResult {
  readonly awarded: boolean;
  readonly xp: number;
  readonly coins: number;
  readonly badges: readonly string[];
}

const COUNTER_KEYS = [
  "lessonsCompleted",
  "videosCompleted",
  "quizzesSubmitted",
  "perfectScores",
  "chaptersCompleted",
  "topicsCompleted",
  "bookmarksCreated",
  "correctAnswers",
] as const;

export async function awardEvent(input: AwardEventInput): Promise<AwardResult> {
  const store = db();
  const eventRef = store.doc(`xpEvents/${input.profileId}_${input.eventKey}`);
  const coinRef = store.doc(`coinTransactions/${input.profileId}_${input.eventKey}`);
  const stateRef = store.doc(`learnerState/${input.profileId}`);
  const profileRef = store.doc(`studentProfiles/${input.profileId}`);
  const dayKey = learningDayKey();
  const dayRef = store.doc(`learnerDays/${input.profileId}_${dayKey}`);

  return store.runTransaction(async (tx) => {
    const existingEvent = await tx.get(eventRef);
    if (existingEvent.exists) {
      return { awarded: false, xp: 0, coins: 0, badges: [] };
    }
    // Existing ledgers used revision-specific keys. A correction may reset
    // completion, but cannot earn another payment for the same resource.
    if (input.relatedId && ["video_complete","lesson_complete","quiz_correct_answer"].includes(input.reason)) {
      const prior=await tx.get(store.collection("xpEvents").where("profileId","==",input.profileId)
        .where("relatedId","==",input.relatedId).where("reason","==",input.reason).limit(1));
      if(!prior.empty) return { awarded:false,xp:0,coins:0,badges:[] };
    }
    if (input.coins > 0) {
      const existingCoin = await tx.get(coinRef);
      if (existingCoin.exists) return { awarded: false, xp: 0, coins: 0, badges: [] };
    }

    const stateSnap = await tx.get(stateRef);
    const state: Doc = stateSnap.exists ? (stateSnap.data() as Doc) : {};
    const daySnap = await tx.get(dayRef);
    const day: Doc = daySnap.exists ? (daySnap.data() as Doc) : {};
    const profileSnap = await tx.get(profileRef);
    const now = FieldValue.serverTimestamp();

    // Base counters after this event.
    const counters: Record<string, number> = {};
    for (const key of COUNTER_KEYS) {
      counters[key] = num(state[key]) + num(input.counterIncrements?.[key] ?? 0);
    }
    const distinctSubjects =
      input.distinctSubjectsCompleted !== undefined
        ? input.distinctSubjectsCompleted
        : num(state.distinctSubjectsCompleted);

    // Daily goal bonus (once per IST day).
    const prevDayXp = num(day.dayXp);
    let addedXp = input.xp;
    let addedCoins = input.coins;
    let includesGoalBonus = false;
    if (input.dayXpEligible && input.xp > 0) {
      if (!day.goalAwarded && prevDayXp < DAILY_GOAL_XP && prevDayXp + input.xp >= DAILY_GOAL_XP) {
        addedXp += XP_RULES.dailyGoal;
        addedCoins += COIN_RULES.dailyGoal;
        includesGoalBonus = true;
      }
    }

    const newXpTotal = num(state.xpTotal) + addedXp;
    const newCoinBalance = num(state.coinBalance) + addedCoins;

    // Only qualifying events update lastLearningDay. A rolling scan would
    // move the run start after 60 days and incorrectly repeat the bonus.
    let currentStreak = num(state.currentStreak);
    let learnerDaysCount = num(state.learnerDaysCount);
    let includesStreakBonus = false;
    if (input.qualifying && state.lastLearningDay !== dayKey) {
      learnerDaysCount += 1;
      currentStreak = state.lastLearningDay === addDaysToKey(dayKey, -1)
        ? currentStreak + 1 : 1;
      const runStart = addDaysToKey(dayKey, -(currentStreak - 1));
      if (currentStreak === 7 && str(state.lastStreakBonusRunStart) !== runStart) {
        addedXp += XP_RULES.sevenDayStreak;
        addedCoins += COIN_RULES.sevenDayStreak;
        includesStreakBonus = true;
      }
    }

    const finalXpTotal = num(state.xpTotal) + addedXp;
    const finalCoinBalance = num(state.coinBalance) + addedCoins;
    const levelInfo = levelForXp(finalXpTotal);

    const badgeCounters: BadgeCounters = {
      lessonsCompleted: counters.lessonsCompleted ?? 0,
      videosCompleted: counters.videosCompleted ?? 0,
      quizzesSubmitted: counters.quizzesSubmitted ?? 0,
      perfectScores: counters.perfectScores ?? 0,
      chaptersCompleted: counters.chaptersCompleted ?? 0,
      distinctSubjectsCompleted: distinctSubjects,
      learnerDaysCount,
      currentStreak,
      bookmarksCreated: counters.bookmarksCreated ?? 0,
    };
    const eligibleBadges = evaluateBadges(badgeCounters);
    // Firestore transactions require all reads before all writes: snapshot
    // every badge doc first, then queue the writes below.
    const badgeSnaps = new Map<string, FirebaseFirestore.DocumentSnapshot>();
    for (const badgeId of eligibleBadges) {
      badgeSnaps.set(badgeId, await tx.get(store.doc(`achievements/${input.profileId}_${badgeId}`)));
    }
    const newBadges: string[] = [];
    for (const badgeId of eligibleBadges) {
      if (!badgeSnaps.get(badgeId)?.exists) {
        tx.set(store.doc(`achievements/${input.profileId}_${badgeId}`), {
          profileId: input.profileId,
          badgeId,
          earnedAt: now,
          sourceEvent: input.eventKey,
        });
        newBadges.push(badgeId);
      }
    }

    tx.set(eventRef, {
      profileId: input.profileId,
      uid: input.uid,
      eventKey: input.eventKey,
      xp: addedXp,
      coins: addedCoins,
      reason: input.reason,
      relatedId: input.relatedId ?? null,
      includesDailyGoalBonus: includesGoalBonus,
      includesStreakBonus,
      createdAt: now,
      schemaVersion: 1,
    });
    if (addedCoins !== 0) {
      tx.set(coinRef, {
        profileId: input.profileId,
        eventKey: input.eventKey,
        amount: addedCoins,
        reason: input.reason,
        relatedId: input.relatedId ?? null,
        balanceAfter: finalCoinBalance,
        createdAt: now,
        schemaVersion: 1,
      });
    }

    const statePatch: Record<string, unknown> = {
      profileId: input.profileId,
      xpTotal: finalXpTotal,
      coinBalance: finalCoinBalance,
      coinEarnedTotal: num(state.coinEarnedTotal) + Math.max(0, addedCoins),
      level: levelInfo.level,
      levelName: levelInfo.name,
      currentStreak,
      longestStreak: Math.max(num(state.longestStreak), currentStreak),
      learnerDaysCount,
      distinctSubjectsCompleted: distinctSubjects,
      updatedAt: now,
    };
    for (const key of COUNTER_KEYS) {
      if (counters[key] !== undefined) statePatch[key] = counters[key];
    }
    if (includesStreakBonus) {
      statePatch.lastStreakBonusRunStart = addDaysToKey(dayKey, -(currentStreak - 1));
    }
    if (input.qualifying) statePatch.lastLearningDay = dayKey;
    if (input.boardId) statePatch.boardId = input.boardId;
    if (input.grade !== undefined) statePatch.grade = input.grade;
    if (input.streamId !== undefined) statePatch.streamId = input.streamId;
    tx.set(stateRef, statePatch, { merge: true });

    tx.set(
      dayRef,
      {
        profileId: input.profileId,
        date: dayKey,
        qualifyingEvents: num(day.qualifyingEvents) + (input.qualifying ? 1 : 0),
        dayXp: prevDayXp + (input.dayXpEligible ? addedXp : 0),
        quizXp: num(day.quizXp) + num(input.quizXp ?? 0),
        goalAwarded: day.goalAwarded === true || includesGoalBonus,
        updatedAt: now,
      },
      { merge: true },
    );

    if (profileSnap.exists) {
      tx.set(profileRef, { xpTotal: finalXpTotal, coinBalance: finalCoinBalance, updatedAt: now }, { merge: true });
    }

    await writeAudit(tx, {
      action: "gamification_award",
      actorUid: input.uid,
      subjectUid: input.profileId,
      eventKey: input.eventKey,
      xp: addedXp,
      coins: addedCoins,
      badges: newBadges,
      source: "gamification",
    });

    void newXpTotal;
    void newCoinBalance;
    return { awarded: true, xp: addedXp, coins: addedCoins, badges: newBadges };
  });
}

interface PublishedLike {
  readonly contentId: string;
  readonly revisionId: string;
  readonly type: string;
  readonly topicId: string | null;
  readonly chapterId: string | null;
  readonly subjectId: string | null;
  readonly curriculumId: string;
}

/**
 * Awards for a newly completed learning resource, plus topic/chapter
 * completion when every required published resource in the unit is now
 * complete against its current revision. Deterministic event keys make
 * repeat calls (retries/refreshes) no-ops.
 */
export async function awardForLearningCompletion(
  learner: {
    uid: string;
    profileId: string;
    boardId?: string;
    grade?: number;
    streamId?: string | null;
  },
  published: PublishedLike,
): Promise<void> {
  const store = db();
  const isVideo = published.type === "video";
  await awardEvent({
    profileId: learner.profileId,
    uid: learner.uid,
    boardId: learner.boardId,
    grade: learner.grade,
    streamId: learner.streamId,
    eventKey: `complete:${published.contentId}`,
    xp: isVideo ? XP_RULES.videoComplete : XP_RULES.lessonComplete,
    coins: isVideo ? COIN_RULES.videoComplete : COIN_RULES.lessonComplete,
    reason: isVideo ? "video_complete" : "lesson_complete",
    relatedId: published.contentId,
    qualifying: true,
    dayXpEligible: true,
    counterIncrements: isVideo ? { videosCompleted: 1 } : { lessonsCompleted: 1 },
    distinctSubjectsCompleted: undefined,
  }).catch((error: unknown) => {
    console.error("[gamification] learning-completion award failed", {
      code: error && typeof error === "object" && "code" in error ? String(error.code) : "unknown",
    });
  });

  // Progress snapshot after the completion write (caller persists first).
  const progressSnap = await store
    .collection("learningProgress")
    .where("learnerProfileId", "==", learner.profileId)
    .limit(501)
    .get();
  const completedByContent = new Map<string, string | null>();
  const completedSubjects = new Set<string>();
  for (const doc of progressSnap.docs) {
    const d = doc.data() as Doc;
    if (str(d.state) === "completed") {
      completedByContent.set(str(d.contentId) ?? doc.id, str(d.completedRevisionId));
      const sid = str(d.subjectId);
      if (sid) completedSubjects.add(sid);
    }
  }

  async function unitComplete(field: "topicId" | "chapterId", id: string | null): Promise<boolean> {
    if (!id) return false;
    const snap = await store.collection("publishedContent").where(field, "==", id).limit(501).get();
    const required = snap.docs
      .map((d) => d.data() as Doc)
      .filter((d) => isRequiredResourceType(str(d.type) ?? ""));
    if (required.length === 0) return false;
    return required.every((d) => {
      const cid = str(d.contentId) ?? "";
      return completedByContent.get(cid) === (str(d.revisionId) ?? "");
    });
  }

  if (published.topicId && (await unitComplete("topicId", published.topicId))) {
    await awardEvent({
      profileId: learner.profileId,
      uid: learner.uid,
    boardId: learner.boardId,
    grade: learner.grade,
    streamId: learner.streamId,
      eventKey: `topic:${published.topicId}`,
      xp: XP_RULES.topicComplete,
      coins: COIN_RULES.topicComplete,
      reason: "topic_complete",
      relatedId: published.topicId,
      qualifying: true,
      dayXpEligible: true,
      counterIncrements: { topicsCompleted: 1 },
      distinctSubjectsCompleted: completedSubjects.size,
    }).catch(() => undefined);
  }
  if (published.chapterId && (await unitComplete("chapterId", published.chapterId))) {
    await awardEvent({
      profileId: learner.profileId,
      uid: learner.uid,
    boardId: learner.boardId,
    grade: learner.grade,
    streamId: learner.streamId,
      eventKey: `chapter:${published.chapterId}`,
      xp: XP_RULES.chapterComplete,
      coins: COIN_RULES.chapterComplete,
      reason: "chapter_complete",
      relatedId: published.chapterId,
      qualifying: true,
      dayXpEligible: true,
      counterIncrements: { chaptersCompleted: 1 },
      distinctSubjectsCompleted: completedSubjects.size,
    }).catch(() => undefined);
  }
}

export async function awardBookmarkCreated(
  learner: {
    uid: string;
    profileId: string;
    boardId?: string;
    grade?: number;
    streamId?: string | null;
  },
  contentId: string,
): Promise<void> {
  await awardEvent({
    profileId: learner.profileId,
    uid: learner.uid,
    boardId: learner.boardId,
    grade: learner.grade,
    streamId: learner.streamId,
    eventKey: `bookmark:${contentId}`,
    xp: 0,
    coins: 0,
    reason: "bookmark_created",
    relatedId: contentId,
    counterIncrements: { bookmarksCreated: 1 },
  }).catch(() => undefined);
}

/** Summary for dashboards: counters from learnerState (never fabricated). */
export async function loadGamificationSummary(profileId: string): Promise<Record<string, unknown>> {
  const store = db();
  const stateSnap = await store.doc(`learnerState/${profileId}`).get();
  const state: Doc = stateSnap.exists ? (stateSnap.data() as Doc) : {};
  const xp = num(state.xpTotal);
  const levelInfo = levelForXp(xp);
  const achievementsSnap = await store
    .collection("achievements")
    .where("profileId", "==", profileId)
    .limit(50)
    .get();
  const earnedBadges = achievementsSnap.docs.map((d) => ({
    badgeId: str(d.data().badgeId) ?? d.id,
    earnedAt: (d.data().earnedAt as { toDate?: () => Date } | undefined)?.toDate?.()?.toISOString() ?? null,
  }));
  const dayKey = learningDayKey();
  const daySnap = await store.doc(`learnerDays/${profileId}_${dayKey}`).get();
  const day: Doc = daySnap.exists ? (daySnap.data() as Doc) : {};
  return {
    xpTotal: xp,
    coinBalance: num(state.coinBalance),
    coinEarnedTotal: num(state.coinEarnedTotal),
    coinSpentTotal: num(state.coinSpentTotal),
    level: levelInfo.level,
    levelName: str(state.levelName) ?? levelInfo.name,
    nextLevelXp: levelInfo.nextLevelXp,
    currentStreak: num(state.currentStreak),
    longestStreak: num(state.longestStreak),
    todayXp: num(day.dayXp),
    todayQualifyingEvents: num(day.qualifyingEvents),
    dailyGoalXp: DAILY_GOAL_XP,
    dailyGoalMet: day.goalAwarded === true,
    counters: {
      lessonsCompleted: num(state.lessonsCompleted),
      videosCompleted: num(state.videosCompleted),
      quizzesSubmitted: num(state.quizzesSubmitted),
      perfectScores: num(state.perfectScores),
      chaptersCompleted: num(state.chaptersCompleted),
      topicsCompleted: num(state.topicsCompleted),
      bookmarksCreated: num(state.bookmarksCreated),
      correctAnswers: num(state.correctAnswers),
    },
    earnedBadges,
  };
}
