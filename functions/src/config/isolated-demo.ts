export function isolatedDemo(e: Readonly<Record<string, string | undefined>> = process.env) {
  const demo = "demo-gyanichacha";
  return (
    e.TEST_NEXT_BACKEND === "true" &&
    e.NEXT_PUBLIC_APP_ENV === "development" &&
    e.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true" &&
    e.GCLOUD_PROJECT === demo &&
    e.FIREBASE_ADMIN_PROJECT_ID === demo &&
    e.NEXT_PUBLIC_FIREBASE_PROJECT_ID === demo &&
    e.FIRESTORE_EMULATOR_HOST === "127.0.0.1:8080" &&
    e.FIREBASE_AUTH_EMULATOR_HOST === "127.0.0.1:9099" &&
    !e.RENDER &&
    !e.RENDER_SERVICE_ID &&
    !e.K_SERVICE &&
    !e.VERCEL &&
    !e.FUNCTION_TARGET
  );
}
