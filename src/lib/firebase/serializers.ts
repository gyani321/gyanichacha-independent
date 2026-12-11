/**
 * Convert Firestore timestamp-like values into `Date` objects at the service
 * boundary. Firebase Admin timestamps and web SDK Timestamps both expose
 * `toDate()`, which keeps this helper SDK-agnostic.
 */
export function toFirestoreDate(value: unknown): Date | null {
  if (value instanceof Date) {
    return value;
  }

  if (
    typeof value === "object" &&
    value !== null &&
    "toDate" in value &&
    typeof (value as { toDate: unknown }).toDate === "function"
  ) {
    return (value as { toDate: () => Date }).toDate();
  }

  return null;
}
