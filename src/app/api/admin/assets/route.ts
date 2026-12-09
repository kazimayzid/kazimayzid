import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { randomUUID } from "node:crypto";
import { MediaProvider } from "@/generated/prisma/client";
import { getAdminAccess, userAssetPrefix } from "@/server/admin";
import { getDb } from "@/server/db";
import { isSameOriginMutation } from "@/server/request-security";
import { getStorageClient, NEON_UPLOADS_BUCKET } from "@/server/storage";

export const runtime = "nodejs";

const maxUploadBytes = 10 * 1024 * 1024;
const allowedTypes = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["application/pdf", "pdf"],
]);

function safeStorageFailure() {
  return Response.json({ error: "Object Storage request failed." }, { status: 502 });
}

export async function GET(request: Request) {
  const access = await getAdminAccess();
  if (!access.user) return access.response;

  const prefix = userAssetPrefix(access.user.id);
  const key = new URL(request.url).searchParams.get("key");
  const client = getStorageClient();

  try {
    if (key) {
      if (!key.startsWith(prefix)) {
        return Response.json({ error: "Asset not found." }, { status: 404 });
      }
      const object = await client.send(
        new GetObjectCommand({ Bucket: NEON_UPLOADS_BUCKET, Key: key }),
      );
      if (!object.Body) return Response.json({ error: "Asset not found." }, { status: 404 });
      const bytes = await object.Body.transformToByteArray();
      const body = new ArrayBuffer(bytes.byteLength);
      new Uint8Array(body).set(bytes);
      return new Response(body, {
        headers: {
          "Content-Type": object.ContentType ?? "application/octet-stream",
          "Content-Length": String(bytes.byteLength),
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    const listing = await client.send(
      new ListObjectsV2Command({ Bucket: NEON_UPLOADS_BUCKET, Prefix: prefix, MaxKeys: 50 }),
    );
    return Response.json({
      assets: (listing.Contents ?? []).flatMap((item) =>
        item.Key
          ? [{ key: item.Key, size: item.Size ?? 0, lastModified: item.LastModified?.toISOString() ?? null }]
          : [],
      ),
    });
  } catch {
    return safeStorageFailure();
  }
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return Response.json({ error: "Request rejected." }, { status: 403 });
  const access = await getAdminAccess();
  if (!access.user) return access.response;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "Expected a multipart upload." }, { status: 400 });
  }

  const file = form.get("file");
  if (typeof File === "undefined" || !(file instanceof File)) {
    return Response.json({ error: "Choose a file to upload." }, { status: 400 });
  }

  const extension = allowedTypes.get(file.type);
  if (!extension) {
    return Response.json({ error: "Use a JPEG, PNG, WebP, or PDF file." }, { status: 415 });
  }
  if (file.size === 0 || file.size > maxUploadBytes) {
    return Response.json({ error: "Files must be between 1 byte and 10 MB." }, { status: 413 });
  }

  const key = `${userAssetPrefix(access.user.id)}${randomUUID()}.${extension}`;
  try {
    await getStorageClient().send(
      new PutObjectCommand({
        Bucket: NEON_UPLOADS_BUCKET,
        Key: key,
        Body: Buffer.from(await file.arrayBuffer()),
        ContentType: file.type,
      }),
    );
    return Response.json({ key, size: file.size, contentType: file.type }, { status: 201 });
  } catch {
    return safeStorageFailure();
  }
}

export async function DELETE(request: Request) {
  if (!isSameOriginMutation(request)) return Response.json({ error: "Request rejected." }, { status: 403 });
  const access = await getAdminAccess();
  if (!access.user) return access.response;

  let key: unknown;
  try {
    key = (await request.json()).key;
  } catch {
    return Response.json({ error: "Expected a JSON asset key." }, { status: 400 });
  }

  if (typeof key !== "string" || !key.startsWith(userAssetPrefix(access.user.id))) {
    return Response.json({ error: "Asset not found." }, { status: 404 });
  }

  try {
    const db = getDb();
    const media = await db.media.findFirst({ where: { storageKey: key }, select: { id: true, provider: true } });
    if (media && media.provider !== MediaProvider.NEON) {
      return Response.json({ error: "This file is associated with content and cannot be deleted from the media library." }, { status: 409 });
    }
    if (media) {
      const removed = await db.media.deleteMany({
        where: {
          id: media.id,
          provider: MediaProvider.NEON,
          profileImage: { is: null },
          projectCovers: { none: {} },
          projectGalleryItems: { none: {} },
          serviceCovers: { none: {} },
          skillIcons: { none: {} },
          resumes: { none: {} },
        },
      });
      if (removed.count !== 1) {
        return Response.json({ error: "This file is associated with content and cannot be deleted from the media library." }, { status: 409 });
      }
    }
  } catch {
    return Response.json({ error: "Object Storage request failed." }, { status: 502 });
  }

  try {
    await getStorageClient().send(
      new DeleteObjectCommand({ Bucket: NEON_UPLOADS_BUCKET, Key: key }),
    );
    return new Response(null, { status: 204 });
  } catch {
    return safeStorageFailure();
  }
}
