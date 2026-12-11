import { logger } from "firebase-functions";

const REDACTED_KEYS = new Set([
  "authorization",
  "password",
  "token",
  "idtoken",
  "accesstoken",
  "refreshtoken",
  "secret",
  "apikey",
  "privatekey",
  "email",
  "phone",
]);

type LogValue = string | number | boolean | null | undefined;
type LogContext = Readonly<Record<string, LogValue>>;

function sanitize(context: LogContext | undefined): Record<string, LogValue> {
  if (!context) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(context).map(([key, value]) => [
      key,
      REDACTED_KEYS.has(key.toLowerCase()) ? "[redacted]" : value,
    ]),
  );
}

export function logInfo(message: string, context?: LogContext): void {
  logger.info(message, sanitize(context));
}

export function logWarn(message: string, context?: LogContext): void {
  logger.warn(message, sanitize(context));
}

export function logError(message: string, context?: LogContext): void {
  logger.error(message, sanitize(context));
}
