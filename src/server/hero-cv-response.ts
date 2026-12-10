import "server-only";

import { GetObjectCommand } from "@aws-sdk/client-s3";
import { MediaProvider, MediaResourceType, type Resume } from "@/generated/prisma/client";
import { getDb } from "@/server/db";
import { getCvDownloadName } from "@/server/hero-settings";
import { isPrivateHeroCvStorageKey } from "@/server/hero-cv";
import { getStorageClient, NEON_UPLOADS_BUCKET } from "@/server/storage";

type ResumeWithMedia = Resume & {
  media: {
    provider: MediaProvider;
    resourceType: MediaResourceType;
    storageKey: string;
    mimeType: string | null;
    fileSize: number | null;
    originalFileName: string | null;
  };
};

export async function getCvFileResponse(resume: ResumeWithMedia | null, disposition: "inline" | "attachment") {
  if (!resume || resume.media.provider !== MediaProvider.NEON || resume.media.resourceType !== MediaResourceType.RAW ||
      resume.media.mimeType !== "application/pdf" || !isPrivateHeroCvStorageKey(resume.media.storageKey)) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  }

  try {
    const object = await getStorageClient().send(new GetObjectCommand({ Bucket: NEON_UPLOADS_BUCKET, Key: resume.media.storageKey }));
    if (!object.Body) return new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
    const bytes = await object.Body.transformToByteArray();
    const fileName = getCvDownloadName(resume.media.originalFileName ?? resume.displayName);
    const asciiName = fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
    const encodedFileName = encodeURIComponent(fileName).replace(/[!'()*]/g, (character) =>
      `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
    );
    const body = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(body).set(bytes);
    return new Response(body, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Length": String(bytes.byteLength),
        "Content-Disposition": `${disposition}; filename="${asciiName}"; filename*=UTF-8''${encodedFileName}`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return Response.json({ error: "CV file could not be loaded." }, { status: 502, headers: { "Cache-Control": "private, no-store" } });
  }
}

export async function getConfiguredResume(currentCvResumeId: string | null, requireActive: boolean) {
  if (!currentCvResumeId) return null;
  const resume = await getDb().resume.findUnique({ where: { id: currentCvResumeId }, include: { media: true } });
  if (!resume || (requireActive && !resume.isActive)) return null;
  return resume as ResumeWithMedia;
}
