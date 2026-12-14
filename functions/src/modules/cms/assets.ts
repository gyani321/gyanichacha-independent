import { FieldValue } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import { parseInput } from "../../utils/validation";
import { db } from "../accounts/provisioning";
import { permissionDenied } from "../../utils/errors";
import {
  auditInTx,
  failedPrecondition,
  isoOf,
  loadCmsCaller,
  loadContributorProfile,
  type CmsCaller,
} from "./shared";

/**
 * CMS upload architecture (Phase 5D/5E/5I.5). Files are uploaded by the
 * client SDK directly to `pending/{uid}/{assetId}/…` under Storage rules
 * (owner + author claims only, size/type ceilings in rules). This module
 * registers intent, then finalizes by checking the REAL object (size +
 * declared MIME from Storage metadata, then magic bytes). Bytes are never
 * stored in Firestore. Unverified assets cannot be referenced by a
 * submittable revision; malware scanning is NOT claimed (production blocker).
 */

export const ASSET_LIMITS = {
  video: { maxBytes: 25 * 1024 * 1024, contentTypes: ["video/mp4", "video/webm"] },
  pdf: { maxBytes: 10 * 1024 * 1024, contentTypes: ["application/pdf"] },
  image: { maxBytes: 5 * 1024 * 1024, contentTypes: ["image/png", "image/jpeg", "image/webp"] },
} as const;
export type AssetKind = keyof typeof ASSET_LIMITS;

function sanitizeFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "file";
  const cleaned = base.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+/, "").slice(0, 80);
  return cleaned.length > 0 ? cleaned : "file";
}

async function assertCanUpload(caller: CmsCaller): Promise<void> {
  if (caller.role === "editor" || caller.role === "super-admin") return;
  if (caller.role === "contributor") {
    const profile = await loadContributorProfile(db(), caller.uid);
    if (!profile || profile.status !== "approved") {
      throw permissionDenied("Contributor access is not currently approved.");
    }
    return;
  }
  throw permissionDenied("This account cannot upload educational content.");
}

const intentInput = z.object({
  kind: z.enum(["video", "pdf", "image"]),
  fileName: z.string().trim().min(1).max(200),
  contentType: z.string().trim().min(1).max(100),
  sizeBytes: z.number().int().min(1).max(30 * 1024 * 1024),
});

export const createUploadIntent = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const caller = await loadCmsCaller(request);
    await assertCanUpload(caller);
    const input = parseInput(intentInput, request.data ?? {});
    const limits = ASSET_LIMITS[input.kind];
    if (!limits.contentTypes.includes(input.contentType as never)) {
      throw failedPrecondition(
        `Content type ${input.contentType} is not allowed for ${input.kind} uploads.`,
      );
    }
    if (input.sizeBytes > limits.maxBytes) {
      throw failedPrecondition(
        `${input.kind} uploads are limited to ${Math.round(limits.maxBytes / (1024 * 1024))} MiB in this build.`,
      );
    }
    const store = db();
    const ref = store.collection("assets").doc();
    const safeName = sanitizeFileName(input.fileName);
    const path = `pending/${caller.uid}/${ref.id}/${safeName}`;
    await store.runTransaction(async (tx) => {
      tx.set(ref, {
        ownerUid: caller.uid,
        kind: input.kind,
        path,
        fileName: safeName,
        declaredContentType: input.contentType,
        declaredSizeBytes: input.sizeBytes,
        status: "pending",
        verification: null,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      await auditInTx(tx, caller.uid, "asset_upload_intent_created", caller.uid, `asset:${ref.id}`);
    });
    return { assetId: ref.id, path, maxBytes: limits.maxBytes };
  },
);

function sniffMatches(kind: AssetKind, header: Buffer): boolean {
  if (kind === "pdf") return header.subarray(0, 5).toString("ascii") === "%PDF-";
  if (kind === "image") {
    const png = header.length >= 8 && header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47;
    const jpeg = header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
    const webp =
      header.length >= 12 &&
      header.subarray(0, 4).toString("ascii") === "RIFF" &&
      header.subarray(8, 12).toString("ascii") === "WEBP";
    return png || jpeg || webp;
  }
  // video: mp4 has ftyp at bytes 4..8; webm starts with EBML magic 1A45DFA3.
  const webm = header.length >= 4 && header[0] === 0x1a && header[1] === 0x45 && header[2] === 0xdf && header[3] === 0xa3;
  const mp4 = header.length >= 8 && header.subarray(4, 8).toString("ascii") === "ftyp";
  return mp4 || webm;
}

async function readHeader(path: string, bytes = 512): Promise<Buffer> {
  const file = getStorage().bucket().file(path);
  const chunks: Buffer[] = [];
  let total = 0;
  await new Promise<void>((resolvePromise, rejectPromise) => {
    const stream = file.createReadStream({ start: 0, end: bytes - 1 });
    stream.on("data", (chunk: Buffer) => {
      chunks.push(chunk);
      total += chunk.length;
      if (total >= bytes) stream.destroy();
    });
    stream.on("end", () => resolvePromise());
    stream.on("error", (error: Error) => {
      if (total > 0) resolvePromise();
      else rejectPromise(error);
    });
  });
  return Buffer.concat(chunks);
}

export async function assertAssetUsable(assetId: string, caller: CmsCaller): Promise<void> {
  const snap = await db().doc(`assets/${assetId}`).get();
  if (!snap.exists) {
    throw failedPrecondition(`Asset ${assetId} was not found.`);
  }
  const data = snap.data() as Record<string, unknown>;
  const ownerUid = String(data.ownerUid ?? "");
  const privileged = caller.role === "editor" || caller.role === "super-admin";
  if (!privileged && ownerUid !== caller.uid) {
    throw permissionDenied("This asset belongs to another contributor.");
  }
  if (data.status !== "verified") {
    throw failedPrecondition("The uploaded file has not been verified yet.");
  }
}

export const finalizeAsset = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await loadCmsCaller(request);
  const input = parseInput(
    z.object({ assetId: z.string().trim().min(1).max(200) }),
    request.data ?? {},
  );
  const store = db();
  const ref = store.doc(`assets/${input.assetId}`);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError("not-found", "Asset was not found.");
  const data = snap.data() as Record<string, unknown>;
  const ownerUid = String(data.ownerUid ?? "");
  if (ownerUid !== caller.uid && caller.role !== "editor" && caller.role !== "super-admin") {
    throw permissionDenied("This asset belongs to another contributor.");
  }
  const kind = String(data.kind ?? "") as AssetKind;
  const limits = ASSET_LIMITS[kind];
  const path = String(data.path ?? "");
  let status: "verified" | "rejected" = "rejected";
  let detail = "";
  let actualSize: number | null = null;
  let actualType: string | null = null;
  try {
    const file = getStorage().bucket().file(path);
    const [metadata] = await file.getMetadata();
    actualSize = Number(metadata.size ?? 0);
    actualType = typeof metadata.contentType === "string" ? metadata.contentType : null;
    if (!limits) {
      detail = "Unknown asset kind.";
    } else if (actualSize <= 0 || actualSize > limits.maxBytes) {
      detail = `File size ${actualSize} bytes exceeds the ${kind} limit.`;
    } else if (!actualType || !limits.contentTypes.includes(actualType as never)) {
      detail = `Stored content type ${actualType ?? "(none)"} is not allowed for ${kind}.`;
    } else {
      const header = await readHeader(path);
      if (sniffMatches(kind, header)) {
        status = "verified";
        detail = "Magic bytes, size and content type verified.";
      } else {
        detail = "File signature does not match its declared type.";
      }
    }
  } catch {
    detail = "Storage object not found or unreadable.";
  }
  await store.runTransaction(async (tx) => {
    tx.update(ref, {
      status,
      actualSizeBytes: actualSize,
      actualContentType: actualType,
      verification: {
        method: "storage-metadata+magic-bytes",
        detail,
        at: FieldValue.serverTimestamp(),
      },
      updatedAt: FieldValue.serverTimestamp(),
    });
    await auditInTx(tx, caller.uid, `asset_${status}`, ownerUid, `asset:${input.assetId}`);
  });
  return { status, detail };
});

export const getAsset = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await loadCmsCaller(request);
  const input = parseInput(
    z.object({ assetId: z.string().trim().min(1).max(200) }),
    request.data ?? {},
  );
  const snap = await db().doc(`assets/${input.assetId}`).get();
  if (!snap.exists) throw new HttpsError("not-found", "Asset was not found.");
  const d = snap.data() as Record<string, unknown>;
  const privileged =
    caller.role === "editor" ||
    caller.role === "super-admin" ||
    caller.role === "reviewer" ||
    caller.role === "admin";
  if (!privileged && String(d.ownerUid ?? "") !== caller.uid) {
    throw permissionDenied("This asset belongs to another contributor.");
  }
  return {
    asset: {
      id: snap.id,
      ownerUid: d.ownerUid ?? null,
      kind: d.kind ?? null,
      path: d.path ?? null,
      fileName: d.fileName ?? null,
      status: d.status ?? null,
      declaredContentType: d.declaredContentType ?? null,
      actualContentType: d.actualContentType ?? null,
      actualSizeBytes: d.actualSizeBytes ?? null,
      verification: d.verification ?? null,
      createdAt: isoOf(d.createdAt),
      updatedAt: isoOf(d.updatedAt),
    },
  };
});
