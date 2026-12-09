-- Add a first-party media provider for objects in the existing private Neon bucket.
ALTER TYPE "media_provider" ADD VALUE 'NEON';

-- Ordered gallery references belong to a project. Removing a gallery entry never
-- removes its shared Media row or object from Object Storage.
CREATE TABLE "project_gallery_items" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "mediaId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "altText" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_gallery_items_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "project_gallery_items_projectId_mediaId_key"
    ON "project_gallery_items"("projectId", "mediaId");
CREATE INDEX "project_gallery_items_projectId_sortOrder_idx"
    ON "project_gallery_items"("projectId", "sortOrder");
CREATE INDEX "project_gallery_items_mediaId_idx"
    ON "project_gallery_items"("mediaId");

ALTER TABLE "project_gallery_items"
    ADD CONSTRAINT "project_gallery_items_projectId_fkey"
    FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "project_gallery_items"
    ADD CONSTRAINT "project_gallery_items_mediaId_fkey"
    FOREIGN KEY ("mediaId") REFERENCES "media"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
