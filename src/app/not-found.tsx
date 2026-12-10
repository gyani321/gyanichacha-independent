import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-start px-6 py-24">
      <p className="text-sm font-semibold uppercase tracking-widest text-brand">404</p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
        This page does not exist yet.
      </h1>
      <p className="mt-4 text-base leading-7 text-muted">
        GyaniChacha is still being built phase by phase. The page you requested may belong to a
        future release.
      </p>
      <Link
        href="/"
        className="mt-8 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-strong"
      >
        Return to the development home page
      </Link>
    </div>
  );
}
