/** Base application error with a stable code that is safe to surface in logs. */
export class AppError extends Error {
  readonly code: string;

  constructor(code: string, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "AppError";
    this.code = code;
  }
}

/** Configuration is missing, contradictory or unsafe for the active environment. */
export class FirebaseConfigurationError extends AppError {
  constructor(message: string) {
    super("firebase/configuration-error", message);
    this.name = "FirebaseConfigurationError";
  }
}

/** A document does not match the expected runtime schema. */
export class DataIntegrityError extends AppError {
  constructor(collectionName: string, documentId: string) {
    super(
      "data/integrity-error",
      `Document ${collectionName}/${documentId} does not match the expected schema.`,
    );
    this.name = "DataIntegrityError";
  }
}

/** The requested operation is intentionally unavailable in this phase. */
export class NotImplementedError extends AppError {
  constructor(feature: string) {
    super("feature/not-implemented", `${feature} is not implemented in Phase 2.`);
    this.name = "NotImplementedError";
  }
}
