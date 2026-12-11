import { readFileSync } from "node:fs";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestContext,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { getBytes, ref, uploadBytes, type FirebaseStorage } from "firebase/storage";
import { afterAll, beforeAll, beforeEach, describe, test } from "vitest";

const PROJECT_ID = "demo-gyanichacha";
const CONTENT_TYPE = { contentType: "text/plain" };
const PAYLOAD = new Uint8Array([71, 121, 97, 110, 105]);

let testEnv: RulesTestEnvironment;

function storageFor(context: RulesTestContext): FirebaseStorage {
  return context.storage() as unknown as FirebaseStorage;
}

function unauthenticatedStorage(): FirebaseStorage {
  return storageFor(testEnv.unauthenticatedContext());
}

function authenticatedStorage(uid: string, claims: Record<string, unknown> = {}): FirebaseStorage {
  return storageFor(testEnv.authenticatedContext(uid, claims));
}

async function seedStorage(): Promise<void> {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const storage = storageFor(context);

    await uploadBytes(ref(storage, "public/curriculum/demo/readme.txt"), PAYLOAD, CONTENT_TYPE);
    await uploadBytes(
      ref(storage, "private/students/demo_student_001/notes.txt"),
      PAYLOAD,
      CONTENT_TYPE,
    );
    await uploadBytes(
      ref(storage, "private/students/demo_student_002/notes.txt"),
      PAYLOAD,
      CONTENT_TYPE,
    );
    await uploadBytes(ref(storage, "private/drafts/demo-draft.txt"), PAYLOAD, CONTENT_TYPE);
    await uploadBytes(ref(storage, "private/premium/demo-premium.txt"), PAYLOAD, CONTENT_TYPE);
  });
}

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    storage: {
      rules: readFileSync(new URL("../../storage.rules", import.meta.url), "utf8"),
    },
  });
});

beforeEach(async () => {
  await testEnv.clearStorage();
  await seedStorage();
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe("public curriculum storage", () => {
  test("approved public curriculum files are readable without authentication", async () => {
    await assertSucceeds(
      getBytes(ref(unauthenticatedStorage(), "public/curriculum/demo/readme.txt")),
    );
  });

  test("ordinary users cannot upload public curriculum resources", async () => {
    const storage = authenticatedStorage("demo_student_001", { role: "student" });

    await assertFails(
      uploadBytes(ref(storage, "public/curriculum/demo/forged.txt"), PAYLOAD, CONTENT_TYPE),
    );
  });

  test("an administrator cannot upload public curriculum through client rules", async () => {
    const storage = authenticatedStorage("demo_admin_001", { role: "admin" });

    await assertFails(
      uploadBytes(ref(storage, "public/curriculum/demo/forged.txt"), PAYLOAD, CONTENT_TYPE),
    );
  });
});

describe("private storage", () => {
  test("student files are not publicly accessible", async () => {
    await assertFails(
      getBytes(ref(unauthenticatedStorage(), "private/students/demo_student_001/notes.txt")),
    );
  });

  test("a student can read only their own private files", async () => {
    const storage = authenticatedStorage("demo_student_001", { role: "student" });

    await assertSucceeds(getBytes(ref(storage, "private/students/demo_student_001/notes.txt")));
    await assertFails(getBytes(ref(storage, "private/students/demo_student_002/notes.txt")));
  });

  test("a student cannot upload to a private student path", async () => {
    const storage = authenticatedStorage("demo_student_001", { role: "student" });

    await assertFails(
      uploadBytes(
        ref(storage, "private/students/demo_student_001/upload.txt"),
        PAYLOAD,
        CONTENT_TYPE,
      ),
    );
  });

  test("draft resources are restricted to administrators", async () => {
    const adminStorage = authenticatedStorage("demo_admin_001", { role: "admin" });
    const studentStorage = authenticatedStorage("demo_student_001", { role: "student" });

    await assertSucceeds(getBytes(ref(adminStorage, "private/drafts/demo-draft.txt")));
    await assertFails(getBytes(ref(studentStorage, "private/drafts/demo-draft.txt")));
    await assertFails(getBytes(ref(unauthenticatedStorage(), "private/drafts/demo-draft.txt")));
  });

  test("premium resources are denied to all clients", async () => {
    const studentStorage = authenticatedStorage("demo_student_001", { role: "student" });
    const adminStorage = authenticatedStorage("demo_admin_001", { role: "admin" });

    await assertFails(getBytes(ref(studentStorage, "private/premium/demo-premium.txt")));
    await assertFails(getBytes(ref(adminStorage, "private/premium/demo-premium.txt")));
    await assertFails(getBytes(ref(unauthenticatedStorage(), "private/premium/demo-premium.txt")));
  });

  test("unapproved paths are denied", async () => {
    await assertFails(getBytes(ref(unauthenticatedStorage(), "misc/unapproved.txt")));
    await assertFails(
      uploadBytes(ref(unauthenticatedStorage(), "misc/unapproved.txt"), PAYLOAD, CONTENT_TYPE),
    );
  });
});
