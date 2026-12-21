import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

/**
 * Locale routing proxy (Next.js 16 renamed middleware to proxy).
 *
 * Adds the locale prefix to public paths, remembers the visitor's choice in a
 * cookie and redirects the bare `/` entry point to the preferred locale.
 */
import { approved, paths } from "./config/indexing";
import type { NextRequest } from "next/server";
const localize = createMiddleware(routing);
export default function proxy(req: NextRequest) {
  const response = localize(req);
  if (
    !approved() ||
    !paths.some((p) => routing.locales.some((l) => req.nextUrl.pathname === "/" + l + p))
  )
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  return response;
}

export const config = {
  // Skip API routes, Next internals and any request for a file with an extension.
  matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
};
