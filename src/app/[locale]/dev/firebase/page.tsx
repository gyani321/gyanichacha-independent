import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { FirebaseProbe } from "@/components/dev/firebase-probe";
import { getFirebaseEnvironmentInfo } from "@/lib/firebase/emulators";

export const metadata: Metadata = {
  title: "Firebase diagnostics",
  robots: { index: false, follow: false },
};

/**
 * Development-only configuration inspection and connectivity probe.
 *
 * This page does not expose credentials, student data or secret values. The
 * server section reports mode/configuration presence; the browser probe
 * (`FirebaseProbe`) separately reports SDK initialization and the outcome of
 * one safe, content-hidden read. A permission-denied result means the
 * server was reachable and rules withheld access — expected before
 * authorized rules are deployed to a cloud project.
 */
export default function FirebaseDiagnosticsPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  const environment = getFirebaseEnvironmentInfo();
  const clientKeys = [
    "NEXT_PUBLIC_FIREBASE_API_KEY",
    "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
    "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
    "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
    "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
    "NEXT_PUBLIC_FIREBASE_APP_ID",
    "NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID",
    "NEXT_PUBLIC_FIREBASE_CLOUD_DEV",
  ] as const;

  return (
    <main id="main-content" className="container-page py-10">
      <Link href="/" className="text-sm font-semibold text-brand-strong hover:underline">
        ← Back to GyaniChacha
      </Link>
      <p className="mt-8 text-xs font-semibold uppercase tracking-widest text-muted">
        Development only
      </p>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink">
        Firebase diagnostics
      </h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
        This route is unavailable in production builds. It reports mode, configuration presence and
        a live browser probe; it does not expose credentials or personal data. Switch modes only by
        restarting via <code className="rounded bg-black/5 px-1 py-0.5">npm run dev:local</code> or{" "}
        <code className="rounded bg-black/5 px-1 py-0.5">npm run dev:cloud</code> — never both at
        once.
      </p>

      <dl className="mt-8 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-border bg-surface p-4">
          <dt className="text-xs font-semibold uppercase tracking-widest text-muted">
            Active mode
          </dt>
          <dd className="mt-1 text-lg font-semibold text-ink">{environment.mode}</dd>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <dt className="text-xs font-semibold uppercase tracking-widest text-muted">App env</dt>
          <dd className="mt-1 text-lg font-semibold text-ink">{environment.appEnv}</dd>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <dt className="text-xs font-semibold uppercase tracking-widest text-muted">
            Emulator mode
          </dt>
          <dd className="mt-1 text-lg font-semibold text-ink">
            {environment.emulatorMode ? "Enabled" : "Disabled"}
          </dd>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <dt className="text-xs font-semibold uppercase tracking-widest text-muted">
            Cloud-dev mode
          </dt>
          <dd className="mt-1 text-lg font-semibold text-ink">
            {environment.cloudDevMode ? "Enabled" : "Disabled"}
          </dd>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <dt className="text-xs font-semibold uppercase tracking-widest text-muted">Project</dt>
          <dd className="mt-1 text-lg font-semibold text-ink">{environment.projectId}</dd>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <dt className="text-xs font-semibold uppercase tracking-widest text-muted">
            Firestore endpoint
          </dt>
          <dd className="mt-1 text-sm font-semibold text-ink">
            {environment.emulatorMode
              ? environment.firestoreEmulatorHost
              : "Cloud Firestore (live project)"}
          </dd>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <dt className="text-xs font-semibold uppercase tracking-widest text-muted">
            Analytics collection
          </dt>
          <dd className="mt-1 text-sm font-semibold text-ink">
            Disabled — measurementId is not initialized pending privacy review
          </dd>
        </div>
      </dl>

      <FirebaseProbe />

      <div className="mt-8 rounded-xl border border-border bg-surface p-5">
        <h2 className="font-display text-lg font-bold text-ink">Client configuration presence</h2>
        <ul className="mt-3 space-y-2 text-sm text-muted">
          {clientKeys.map((key) => {
            const configured = Boolean(process.env[key]);

            return (
              <li key={key} className="flex items-center justify-between gap-4">
                <span className="font-mono text-xs">{key}</span>
                <span className={configured ? "font-semibold text-success" : "font-semibold"}>
                  {configured ? "present" : "not set"}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-xs leading-5 text-muted">
          Emulator mode uses synthetic values, so missing cloud keys are expected locally. Storage
          bucket presence is informational only in cloud-dev: Auth/Firestore initialize without it,
          and Storage/Functions stay unavailable there by design. Run{" "}
          <code className="rounded bg-black/5 px-1 py-0.5">npm run test:firebase</code> to verify
          rules and functions against the emulator suite.
        </p>
      </div>
    </main>
  );
}
