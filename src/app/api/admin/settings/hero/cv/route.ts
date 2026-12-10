import { DeleteObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { MediaProvider, MediaResourceType } from "@/generated/prisma/client";
import { getAdminAccess, userAssetPrefix } from "@/server/admin";
import { isPdfFile, isPrivateHeroCvStorageKey, getCvMaxUploadBytes } from "@/server/hero-cv";
import { getDb } from "@/server/db";
import { getHeroSettingValue, getCvDownloadName, saveHeroSettingValue } from "@/server/hero-settings";
import { isSameOriginMutation } from "@/server/request-security";
import { getStorageClient, NEON_UPLOADS_BUCKET } from "@/server/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function jsonError(error: string, status: number) {
  return Response.json({ error }, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return jsonError("Request rejected.", 403);
  const access = await getAdminAccess();
  if (!access.user) return access.response;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError("Choose a PDF file to upload.", 400);
  }
  const file = form.get("file");
  if (typeof File === "undefined" || !(file instanceof File)) return jsonError("Choose a PDF file to upload.", 400);

  const maxUploadBytes = getCvMaxUploadBytes();
  const declaredLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > maxUploadBytes + 64 * 1024) {
    return jsonError("The upload request is larger than the configured limit.", 413);
  }
  if (!file.size || file.size > maxUploadBytes) return jsonError("The PDF is empty or larger than the configured upload limit.", 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!isPdfFile(file.name, file.type, bytes)) return jsonError("The file extension, MIME type, and PDF contents must all be valid.", 415);

  const client = getStorageClient();
  const mediaId = randomUUID();
  const storageKey = `${userAssetPrefix(access.user.id)}cv/${mediaId}.pdf`;
  const safeFileName = getCvDownloadName(file.name);
  let uploaded = false;
  try {
    await client.send(new PutObjectCommand({ Bucket: NEON_UPLOADS_BUCKET, Key: storageKey, Body: bytes, ContentType: "application/pdf" }));
    uploaded = true;
    const db = getDb();
    const resume = await db.$transaction(async (tx) => {
      const currentSettings = await getHeroSettingValue(tx);
      const oldResume = currentSettings.currentCvResumeId
        ? await tx.resume.findUnique({ where: { id: currentSettings.currentCvResumeId }, select: { isActive: true } })
        : null;
      await tx.resume.updateMany({ where: { isActive: true }, data: { isActive: false } });
      await tx.media.create({
        data: {
          id: mediaId,
          provider: MediaProvider.NEON,
          storageKey,
          secureUrl: "/api/cv/download",
          resourceType: MediaResourceType.RAW,
          mimeType: "application/pdf",
          format: "pdf",
          fileSize: file.size,
          originalFileName: safeFileName,
        },
      });
      const created = await tx.resume.create({
        data: {
          mediaId,
          displayName: safeFileName,
          isActive: oldResume?.isActive ?? false,
        },
        include: { media: true },
      });
      await saveHeroSettingValue({ ...currentSettings, currentCvResumeId: created.id }, tx);
      return created;
    });
    revalidatePath("/");
    return Response.json({
      cv: {
        id: resume.id,
        fileName: resume.media.originalFileName ?? resume.displayName,
        uploadedAt: resume.uploadedAt.toISOString(),
        isPublished: resume.isActive,
        size: resume.media.fileSize,
      },
    }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
  } catch {
    if (uploaded) {
      try { await client.send(new DeleteObjectCommand({ Bucket: NEON_UPLOADS_BUCKET, Key: storageKey })); } catch { /* orphan remains private */ }
    }
    return jsonError("CV upload could not be completed.", 502);
  }
}

export async function PATCH(request: Request) {
  if (!isSameOriginMutation(request)) return jsonError("Request rejected.", 403);
  const access = await getAdminAccess();
  if (!access.user) return access.response;
  let published: unknown;
  try { published = (await request.json()).published; } catch { return jsonError("Choose whether the CV should be public.", 400); }
  if (typeof published !== "boolean") return jsonError("Choose whether the CV should be public.", 400);

  try {
    const db = getDb();
    const settings = await getHeroSettingValue(db);
    if (!settings.currentCvResumeId) return jsonError("Upload a CV before changing its public availability.", 404);
    const resume = await db.$transaction(async (tx) => {
      const current = await tx.resume.findUnique({ where: { id: settings.currentCvResumeId! }, select: { id: true } });
      if (!current) return null;
      if (published) await tx.resume.updateMany({ where: { isActive: true }, data: { isActive: false } });
      return tx.resume.update({ where: { id: current.id }, data: { isActive: published }, select: { id: true, isActive: true } });
    });
    if (!resume) return jsonError("Current CV was not found.", 404);
    revalidatePath("/");
    return Response.json({ published: resume.isActive }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return jsonError("CV availability could not be updated.", 500);
  }
}

export async function DELETE(request: Request) {
  if (!isSameOriginMutation(request)) return jsonError("Request rejected.", 403);
  const access = await getAdminAccess();
  if (!access.user) return access.response;

  try {
    const db = getDb();
    const removed = await db.$transaction(async (tx) => {
      const settings = await getHeroSettingValue(tx);
      if (!settings.currentCvResumeId) return null;
      const resume = await tx.resume.findUnique({ where: { id: settings.currentCvResumeId }, include: { media: true } });
      if (!resume) {
        await saveHeroSettingValue({ ...settings, currentCvResumeId: null }, tx);
        return null;
      }
      const allowedPrefix = `${userAssetPrefix(access.user.id)}cv/`;
      if (resume.media.provider !== MediaProvider.NEON || resume.media.resourceType !== MediaResourceType.RAW ||
          resume.media.mimeType !== "application/pdf" || !resume.media.storageKey.startsWith(allowedPrefix) ||
          !isPrivateHeroCvStorageKey(resume.media.storageKey)) {
        return "unsupported" as const;
      }
      await tx.resume.delete({ where: { id: resume.id } });
      await tx.media.delete({ where: { id: resume.mediaId } });
      await saveHeroSettingValue({ ...settings, currentCvResumeId: null }, tx);
      return { storageKey: resume.media.storageKey };
    });
    if (!removed) return jsonError("There is no current CV to remove.", 404);
    if (removed === "unsupported") return jsonError("The configured CV is not stored in this private CV folder and was not deleted.", 409);
    revalidatePath("/");
    try {
      await getStorageClient().send(new DeleteObjectCommand({ Bucket: NEON_UPLOADS_BUCKET, Key: removed.storageKey }));
    } catch {
      return jsonError("The CV was unpublished and removed from settings, but its private storage object could not be deleted.", 502);
    }
    return Response.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return jsonError("CV could not be removed.", 500);
  }
}
