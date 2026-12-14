import { ref, uploadBytesResumable, type UploadTask } from "firebase/storage";
import { getFirebaseStorage } from "@/lib/firebase/client";
import { createUploadIntent, finalizeAsset } from "./cms-service";
import { getFirebaseCapabilities } from "@/lib/firebase/capabilities";
import { getFirebaseEnvRecord } from "@/lib/firebase/config";

/**
 * Resumable CMS upload flow (Phase 5D/5E/5I.5): register intent with the
 * server (scope + limits checked there), upload bytes directly to the
 * scoped Storage path with progress/cancel, then finalize so the server
 * verifies size/MIME/magic bytes before the asset can be referenced.
 */

export interface UploadProgress {
  readonly percent: number;
}

export interface UploadHandle {
  readonly task: UploadTask;
  readonly assetId: string;
  readonly path: string;
  cancel: () => void;
}

export type AssetKind = "video" | "pdf" | "image";

export function kindFor(file: File): AssetKind | null {
  if (file.type.startsWith("video/")) return "video";
  if (file.type === "application/pdf") return "pdf";
  if (file.type.startsWith("image/")) return "image";
  return null;
}

export async function startCmsUpload(
  file: File,
  onProgress?: (progress: UploadProgress) => void,
): Promise<UploadHandle & { done: Promise<{ assetId: string; status: string }> }> {
  const kind = kindFor(file);
  if (!kind) {
    throw new Error("Unsupported file type. Use MP4/WebM video, PDF, PNG, JPEG or WebP.");
  }
  if (!getFirebaseCapabilities(getFirebaseEnvRecord()).storage) {
    // Phase 5J.1: file uploads need Cloud Storage (Blaze). External video
    // references and text content remain available in Spark mode.
    throw new Error(
      "File uploads require Cloud Storage (Blaze) and are unavailable in Spark mode. " +
        "You can still add written lessons/notes or link an external video.",
    );
  }
  const intent = await createUploadIntent({
    kind,
    fileName: file.name,
    contentType: file.type,
    sizeBytes: file.size,
  });
  const storageRef = ref(getFirebaseStorage(), intent.path);
  const task = uploadBytesResumable(storageRef, file, { contentType: file.type });
  const done = new Promise<{ assetId: string; status: string }>((resolvePromise, rejectPromise) => {
    task.on(
      "state_changed",
      (snapshot) => {
        const percent =
          snapshot.totalBytes > 0
            ? Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)
            : 0;
        onProgress?.({ percent });
      },
      (error) => rejectPromise(error),
      () => {
        void finalizeAsset(intent.assetId)
          .then((result) => resolvePromise({ assetId: intent.assetId, status: result.status }))
          .catch(rejectPromise);
      },
    );
  });
  return {
    task,
    assetId: intent.assetId,
    path: intent.path,
    cancel: () => task.cancel(),
    done,
  };
}
