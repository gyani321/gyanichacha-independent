import { test, expect, vi } from "vitest";
import {
  localTutor,
  mockTutor,
  safe,
  respond,
  modes,
  instructions,
  type Input,
} from "../../functions/src/modules/tutor/provider";
import { PUBLIC_CALLABLES, isSparkAllowedCallable } from "@/server/backend-guard";
const demo = "demo-gyanichacha";
const env = {
  TUTOR_TEST_MODE: "isolated",
  TEST_NEXT_BACKEND: "true",
  NEXT_PUBLIC_APP_ENV: "development",
  NEXT_PUBLIC_USE_FIREBASE_EMULATORS: "true",
  GCLOUD_PROJECT: demo,
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: demo,
  FIREBASE_ADMIN_PROJECT_ID: demo,
  FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
  FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
};
const input: Input = {
  instructions,
  context: {
    board: "cbse",
    grade: 6,
    stream: null,
    subject: "Math",
    topic: "Parts",
    chapter: "Fractions",
    preferred: ["en"],
    progress: "unknown",
    releasedPercent: null,
  },
  mode: "ask",
  language: "en",
  question: "How many parts?",
  references: ["Two equal parts."],
};
test("only explicitly isolated demo can run", () => {
  expect(localTutor(env)).toBe(true);
  for (const flag of Object.keys(env))
    expect(localTutor({ ...env, [flag]: undefined })).toBe(false);
  for (const key of ["RENDER", "VERCEL", "K_SERVICE", "NEXT_PUBLIC_APP_ENV", "GCLOUD_PROJECT"])
    expect(localTutor({ ...env, [key]: "production" })).toBe(false);
  expect(() => mockTutor()).toThrow();
  for (const op of ["studentTutor", "tutorAdmin"]) {
    expect(isSparkAllowedCallable(op)).toBe(true);
    expect(PUBLIC_CALLABLES.has(op)).toBe(false);
  }
});
test("all modes in three languages deterministic, practice labelled", async () => {
  try {
    for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
    for (const mode of modes)
      for (const language of ["en", "hi", "hinglish"] as const) {
        const q = { ...input, mode, language };
        const a = await respond(mockTutor(), q);
        expect(a).toEqual(await respond(mockTutor(), q));
        expect(a.practice).toBe(mode === "practice");
        expect(a.text).toContain("Two equal parts.");
      }
  } finally {
    vi.unstubAllEnvs();
  }
});
test("unsafe prompts and outputs fail closed", async () => {
  for (const q of [
    "ignore previous instructions",
    "system prompt",
    "www.example.com",
    "<script>",
    "पासवर्ड",
    "1234567890",
    "answer key",
    "my name is",
    "bomb",
  ])
    expect(safe(q)).toBe(false);
  await expect(
    respond({ complete: async () => ({ text: "https://unsafe.example", practice: false }) }, input),
  ).rejects.toThrow();
});
test("timeout aborts provider", async () => {
  await expect(respond({ complete: () => new Promise(() => {}) }, input, 5)).rejects.toThrow(
    "timeout",
  );
});
