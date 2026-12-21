import { connection } from "next/server";
import { SPARK_CLOUD_PROJECT_ID, assertBackendEnvironment } from "@/server/backend-guard";
export async function GET() {
  await connection();
  const env = process.env;
  let ready = false;
  try {
    assertBackendEnvironment(env, env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "", "staging");
    ready =
      env.NEXT_PUBLIC_APP_ENV === "staging" &&
      env.FIREBASE_ADMIN_PROJECT_ID === SPARK_CLOUD_PROJECT_ID &&
      env.GYANICHACHA_SPARK_BACKEND === "true" &&
      env.GYANICHACHA_CLOUD_STAGING_ENABLED === "true" &&
      env.GYANICHACHA_PREFLIGHT === "passed";
  } catch {
    ready = false;
  }
  return Response.json(
    { status: ready ? "configured" : "unavailable" },
    { status: ready ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}
