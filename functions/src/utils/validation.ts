import type { ZodType } from "zod";
import { invalidArgument } from "./errors";

/**
 * Validate untrusted callable input. Invalid input is reported with safe field
 * paths and messages, never with the rejected value or internal stack details.
 */
export function parseInput<T>(schema: ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);

  if (result.success) {
    return result.data;
  }

  throw invalidArgument(
    result.error.issues
      .map((issue) => `${issue.path.join(".") || "payload"}: ${issue.message}`)
      .join("; "),
  );
}
