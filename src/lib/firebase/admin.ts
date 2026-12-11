import "server-only";

/**
 * Server-only entry point for the Firebase Admin SDK.
 *
 * Importing this module from a Client Component is a build-time error. Use
 * `admin-core` only from trusted local scripts.
 */
export * from "./admin-core";
