import "server-only";

import { GetObjectCommand } from "@aws-sdk/client-s3";
import { MediaProvider, MediaResourceType, PublishStatus } from "@/generated/prisma/client";
import { getDb } from "@/server/db";
import { getStorageClient, NEON_UPLOADS_BUCKET } from "@/server/storage";

const allowedImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

export function detectProjectImageType(bytes: Uint8Array): string | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
      bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return "image/png";
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}

export async function imageResponse(storageKey: string, mimeType: string | null) {
  if (!mimeType || !allowedImageTypes.has(mimeType)) return null;
  const object = await getStorageClient().send(new GetObjectCommand({ Bucket: NEON_UPLOADS_BUCKET, Key: storageKey }));
  if (!object.Body) return null;
  const bytes = await object.Body.transformToByteArray();
  const body = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(body).set(bytes);
  return new Response(body, {
    headers: {
      "Content-Type": mimeType,
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": "no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function getPublicProjectImage(mediaId: string) {
  if (!mediaId || mediaId.length > 100) return null;
  const media = await getDb().media.findFirst({
    where: {
      id: mediaId,
      provider: MediaProvider.NEON,
      resourceType: MediaResourceType.IMAGE,
      OR: [
        { projectCovers: { some: { status: PublishStatus.PUBLISHED } } },
        { projectGalleryItems: { some: { project: { status: PublishStatus.PUBLISHED } } } },
      ],
    },
    select: { storageKey: true, mimeType: true },
  });
  return media ? imageResponse(media.storageKey, media.mimeType) : null;
}
