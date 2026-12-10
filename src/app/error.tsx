"use client";

import { useEffect } from "react";
import { APP_NAME } from "@/config";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-start px-6 py-24">
      <p className="text-sm font-semibold uppercase tracking-widest text-brand">
        Something went wrong
      </p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
        We could not load this page.
      </h1>
      <p className="mt-4 text-base leading-7 text-muted">
        {APP_NAME} is still in development. Please try again, or return to the home page if the
        problem continues.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-8 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-strong"
      >
        Try again
      </button>
    </div>
  );
}
