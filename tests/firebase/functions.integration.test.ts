import { describe, expect, test } from "vitest";

const PROJECT_ID = process.env.GCLOUD_PROJECT ?? "demo-gyanichacha";
const FUNCTIONS_ORIGIN = process.env.FUNCTIONS_EMULATOR_HOST
  ? `http://${process.env.FUNCTIONS_EMULATOR_HOST}`
  : "http://127.0.0.1:5001";
const AUTH_ORIGIN = process.env.FIREBASE_AUTH_EMULATOR_HOST
  ? `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`
  : "http://127.0.0.1:9099";

interface CallableResult {
  readonly status: number;
  readonly body: {
    readonly result?: Record<string, unknown>;
    readonly error?: { readonly status?: string; readonly message?: string };
  };
}

async function callFunction(
  name: string,
  data: Record<string, unknown>,
  idToken?: string,
): Promise<CallableResult> {
  const response = await fetch(`${FUNCTIONS_ORIGIN}/${PROJECT_ID}/asia-south1/${name}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
    },
    body: JSON.stringify({ data }),
  });

  return {
    status: response.status,
    body: (await response.json()) as CallableResult["body"],
  };
}

async function createEmulatorUser(): Promise<{ idToken: string; localId: string }> {
  const email = `rules-test-${Date.now()}-${Math.random().toString(16).slice(2)}@example.test`;
  const response = await fetch(
    `${AUTH_ORIGIN}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-api-key`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        password: "TestPass123!",
        returnSecureToken: true,
      }),
    },
  );

  if (!response.ok) {
    throw new Error(`Auth emulator sign-up failed with status ${response.status}.`);
  }

  const body = (await response.json()) as { idToken?: string; localId?: string };

  if (!body.idToken || !body.localId) {
    throw new Error("Auth emulator did not return an ID token and local ID.");
  }

  return { idToken: body.idToken, localId: body.localId };
}

describe("Cloud Functions emulator", () => {
  test("healthCheck is callable without authentication and exposes no secrets", async () => {
    const response = await callFunction("healthCheck", {});

    expect(response.status).toBe(200);
    expect(response.body.result?.status).toBe("ok");
    expect(response.body.result?.service).toBe("gyanichacha-functions");
    expect(JSON.stringify(response.body)).not.toMatch(/private|secret|credential|apiKey/i);
  });

  test("getAuthenticatedContext rejects unauthenticated requests", async () => {
    const response = await callFunction("getAuthenticatedContext", {});

    expect(response.status).toBe(401);
    expect(response.body.error?.status).toBe("UNAUTHENTICATED");
  });

  test("getAuthenticatedContext returns only permitted caller information", async () => {
    const user = await createEmulatorUser();
    const response = await callFunction("getAuthenticatedContext", {}, user.idToken);

    expect(response.status).toBe(200);
    expect(response.body.result?.uid).toBe(user.localId);
    expect(response.body.result).toHaveProperty("role");
    expect(response.body.result).toHaveProperty("emailVerified");
    expect(response.body.result).not.toHaveProperty("email");
    expect(response.body.result).not.toHaveProperty("token");
  });
});
