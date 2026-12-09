import "dotenv/config";

import { DeleteObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { MediaProvider, MediaResourceType, PublishStatus } from "../src/generated/prisma/client";
import { getSingleAdminEmail } from "../src/server/admin-policy";
import { getDb } from "../src/server/db";
import { userAssetPrefix } from "../src/server/storage-policy";
import { getStorageClient, NEON_UPLOADS_BUCKET } from "../src/server/storage";

const expectedDevelopmentBranchId = "br-little-darkness-bix06uco";
const projects = [
  {
    title: "A chatting application",
    slug: "a-chatting-application",
    description: "A chatting application with many features like send friend request, accept or reject friend request, make friends and also block your friends. You can create group, add friends to your group, remove member.",
    repositoryUrl: "https://github.com/kazimayzid/Chatting-app",
    liveUrl: "https://chatting-app-nine-mu.vercel.app/",
    image: "chattingApp.png",
    tags: ["React", "Tailwind", "Firebase", "Redux", "Motion"],
  },
  {
    title: "Innovate",
    slug: "innovate",
    description: null,
    repositoryUrl: "https://github.com/kazimayzid/innovate-by-react-",
    liveUrl: "https://innovate-by-react.vercel.app/",
    image: "innovate.png",
    tags: ["React", "Tailwind"],
  },
  {
    title: "Petroil",
    slug: "petroil",
    description: null,
    repositoryUrl: "https://github.com/kazimayzid/Petroil-",
    liveUrl: "https://petroil-tau.vercel.app/",
    image: "petroil.png",
    tags: ["React", "Tailwind", "Redux"],
  },
  {
    title: "Finsweet",
    slug: "finsweet",
    description: null,
    repositoryUrl: "https://github.com/kazimayzid/finsweet",
    liveUrl: "https://finsweet-ashen-sigma.vercel.app/",
    image: "finsweet.png",
    tags: ["React", "Tailwind"],
  },
] as const;

async function main() {
  if (process.env.NEON_BRANCH !== "development" || process.env.NEON_BRANCH_ID !== expectedDevelopmentBranchId) {
    throw new Error("Legacy project import is restricted to the verified development branch.");
  }
  const ownerEmail = getSingleAdminEmail();
  if (!ownerEmail) throw new Error("The single-admin allowlist is not configured.");

  const db = getDb();
  const client = getStorageClient();
  try {
    const owners = await db.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM neon_auth.user WHERE lower(email) = ${ownerEmail} LIMIT 2
    `;
    if (owners.length !== 1) throw new Error("The configured admin identity could not be confirmed.");
    const prefix = userAssetPrefix(owners[0].id);
    let imported = 0;
    let alreadyPresent = 0;

    for (const [index, project] of projects.entries()) {
      const existing = await db.project.findUnique({ where: { slug: project.slug }, select: { id: true, title: true } });
      if (existing) {
        if (existing.title !== project.title) throw new Error(`A different project already uses the legacy slug “${project.slug}”.`);
        alreadyPresent += 1;
        continue;
      }

      const imageBytes = await readFile(new URL(`../src/assets/${project.image}`, import.meta.url));
      const digest = createHash("sha256").update(imageBytes).digest("hex").slice(0, 16);
      const storageKey = `${prefix}projects/legacy/${project.slug}-${digest}.png`;
      let media = await db.media.findFirst({
        where: { provider: MediaProvider.NEON, storageKey },
        select: { id: true },
      });
      let uploaded = false;
      if (!media) {
        media = { id: randomUUID() };
        try {
          await client.send(new PutObjectCommand({
            Bucket: NEON_UPLOADS_BUCKET,
            Key: storageKey,
            Body: imageBytes,
            ContentType: "image/png",
          }));
          uploaded = true;
          await db.$transaction(async (tx) => {
            await tx.media.create({
              data: {
                id: media!.id,
                provider: MediaProvider.NEON,
                storageKey,
                secureUrl: `/api/projects/media/${media!.id}`,
                resourceType: MediaResourceType.IMAGE,
                mimeType: "image/png",
                format: "png",
                fileSize: imageBytes.byteLength,
                originalFileName: project.image,
              },
            });
            await tx.project.create({
              data: {
                title: project.title,
                slug: project.slug,
                shortDescription: project.description,
                fullDescription: project.description,
                repositoryUrl: project.repositoryUrl,
                liveUrl: project.liveUrl,
                tags: [...project.tags],
                featured: false,
                status: PublishStatus.PUBLISHED,
                sortOrder: index * 10,
                publishedAt: new Date(),
                coverMediaId: media!.id,
              },
            });
          });
        } catch (error) {
          if (uploaded) {
            try {
              const saved = await db.media.findUnique({ where: { id: media.id }, select: { id: true } });
              if (!saved) await client.send(new DeleteObjectCommand({ Bucket: NEON_UPLOADS_BUCKET, Key: storageKey }));
            } catch {
              console.error("An unattached legacy image could not be confirmed for cleanup.");
            }
          }
          throw error;
        }
      } else {
        await db.project.create({
          data: {
            title: project.title,
            slug: project.slug,
            shortDescription: project.description,
            fullDescription: project.description,
            repositoryUrl: project.repositoryUrl,
            liveUrl: project.liveUrl,
            tags: [...project.tags],
            featured: false,
            status: PublishStatus.PUBLISHED,
            sortOrder: index * 10,
            publishedAt: new Date(),
            coverMediaId: media.id,
          },
        });
      }
      imported += 1;
    }

    console.log(JSON.stringify({ imported, alreadyPresent, branch: "development" }));
  } finally {
    await db.$disconnect();
  }
}

main().catch(() => {
  console.error("Legacy project import failed. No production branch was targeted; inspect development rows and private storage before retrying.");
  process.exitCode = 1;
});
