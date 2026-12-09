import { DeleteObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { randomUUID } from "node:crypto";
import { MediaProvider, MediaResourceType } from "@/generated/prisma/client";
import { getAdminAccess, userAssetPrefix } from "@/server/admin";
import { getDb } from "@/server/db";
import { detectProjectImageType } from "@/server/project-media";
import { isSameOriginMutation } from "@/server/request-security";
import { getStorageClient, NEON_UPLOADS_BUCKET } from "@/server/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const maxUploadBytes = 10 * 1024 * 1024;
const extensionForType = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return Response.json({ error: "Request rejected." }, { status: 403 });
  const access = await getAdminAccess();
  if (!access.user) return access.response;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "Choose an image to upload." }, { status: 400 });
  }
  const file = form.get("file");
  if (typeof File === "undefined" || !(file instanceof File)) return Response.json({ error: "Choose an image to upload." }, { status: 400 });
  if (!file.size || file.size > maxUploadBytes) return Response.json({ error: "Images must be between 1 byte and 10 MB." }, { status: 413 });
  if (!(file.type in extensionForType)) return Response.json({ error: "Use a JPEG, PNG, or WebP image." }, { status: 415 });

  const bytes = new Uint8Array(await file.arrayBuffer());
  const detectedType = detectProjectImageType(bytes);
  if (!detectedType || detectedType !== file.type) return Response.json({ error: "The image file contents do not match its type." }, { status: 415 });

  const mediaId = randomUUID();
  const storageKey = `${userAssetPrefix(access.user.id)}projects/${mediaId}.${extensionForType[detectedType]}`;
  const client = getStorageClient();
  let stored = false;
  try {
    await client.send(new PutObjectCommand({ Bucket: NEON_UPLOADS_BUCKET, Key: storageKey, Body: bytes, ContentType: detectedType }));
    stored = true;
    const media = await getDb().media.create({
      data: {
        id: mediaId,
        provider: MediaProvider.NEON,
        storageKey,
        secureUrl: `/api/projects/media/${mediaId}`,
        resourceType: MediaResourceType.IMAGE,
        mimeType: detectedType,
        format: extensionForType[detectedType],
        fileSize: file.size,
        originalFileName: file.name.slice(0, 255),
      },
      select: { id: true, secureUrl: true, mimeType: true, fileSize: true },
    });
    return Response.json({ media: { ...media, url: `/api/admin/projects/media/${media.id}` } }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
  } catch {
    if (stored) {
      try {
        const exists = await getDb().media.findUnique({ where: { id: mediaId }, select: { id: true } });
        if (!exists) await client.send(new DeleteObjectCommand({ Bucket: NEON_UPLOADS_BUCKET, Key: storageKey }));
      } catch {
        console.error("Unattached project image cleanup could not be confirmed.");
      }
    }
    return Response.json({ error: "The image could not be saved. Please try again." }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
