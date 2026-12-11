import { getDownloadURL, ref } from "firebase/storage";
import { NotImplementedError } from "@/lib/errors";
import { getFirebaseStorage } from "@/lib/firebase/client";

/**
 * Storage service foundation.
 *
 * Only public curriculum file reads are implemented. Uploads, draft management
 * and premium delivery require authorization workflows that do not exist yet,
 * so they fail explicitly rather than exposing unrestricted access.
 */

export const PUBLIC_CURRICULUM_PREFIX = "public/curriculum/";

export function assertPublicCurriculumPath(path: string): void {
  if (
    !path.startsWith(PUBLIC_CURRICULUM_PREFIX) ||
    path.includes("..") ||
    path.includes("\\") ||
    path.length <= PUBLIC_CURRICULUM_PREFIX.length
  ) {
    throw new Error("Only paths under public/curriculum/ are approved for public access.");
  }
}

export async function getPublicCurriculumDownloadUrl(path: string): Promise<string> {
  assertPublicCurriculumPath(path);
  return getDownloadURL(ref(getFirebaseStorage(), path));
}

export async function requestProtectedAssetUrl(): Promise<never> {
  throw new NotImplementedError("Protected asset delivery");
}

export async function uploadDraftAsset(): Promise<never> {
  throw new NotImplementedError("Draft asset upload");
}
