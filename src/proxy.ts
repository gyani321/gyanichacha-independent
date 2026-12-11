import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

/**
 * Locale routing proxy (Next.js 16 renamed middleware to proxy).
 *
 * Adds the locale prefix to public paths, remembers the visitor's choice in a
 * cookie and redirects the bare `/` entry point to the preferred locale.
 */
export default createMiddleware(routing);

export const config = {
  // Skip API routes, Next internals and any request for a file with an extension.
  matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
};
