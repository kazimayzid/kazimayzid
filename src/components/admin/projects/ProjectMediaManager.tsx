"use client";

import { useRef, useState, type ChangeEvent } from "react";
import AsyncActionContent from "@/components/ui/AsyncActionContent";

export type ProjectMediaSelection = { mediaId: string; url: string; altText: string };
type GallerySelection = ProjectMediaSelection;

type Props = {
  cover: ProjectMediaSelection | null;
  gallery: GallerySelection[];
  onCoverChange: (cover: ProjectMediaSelection | null) => void;
  onGalleryChange: (gallery: GallerySelection[]) => void;
  onPendingChange?: (pending: boolean) => void;
};

export default function ProjectMediaManager({ cover, gallery, onCoverChange, onGalleryChange, onPendingChange }: Props) {
  const [pendingAction, setPendingAction] = useState<"cover" | "gallery" | null>(null);
  const [message, setMessage] = useState("");
  const pendingRef = useRef<"cover" | "gallery" | null>(null);
  const pending = pendingAction !== null;

  async function upload(file: File): Promise<ProjectMediaSelection | null> {
    if (!file.type.startsWith("image/")) {
      setMessage("Choose a JPEG, PNG, or WebP image.");
      return null;
    }
    if (file.size > 10 * 1024 * 1024) {
      setMessage("Images must be 10 MB or smaller.");
      return null;
    }
    const form = new FormData();
    form.set("file", file);
    const response = await fetch("/api/admin/projects/media", { method: "POST", body: form });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.media) throw new Error(result.error ?? "The image could not be uploaded.");
    return { mediaId: result.media.id, url: result.media.url, altText: "" };
  }

  async function chooseCover(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file || pendingRef.current) return;
    pendingRef.current = "cover";
    setPendingAction("cover");
    onPendingChange?.(true);
    setMessage("");
    try {
      const media = await upload(file);
      if (media) onCoverChange(media);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The image could not be uploaded.");
    } finally {
      pendingRef.current = null;
      setPendingAction(null);
      onPendingChange?.(false);
    }
  }

  async function chooseGallery(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (!files.length || pendingRef.current) return;
    pendingRef.current = "gallery";
    setPendingAction("gallery");
    onPendingChange?.(true);
    setMessage("");
    const additions: GallerySelection[] = [];
    let rejectedFiles = 0;
    try {
      for (const file of files) {
        const media = await upload(file);
        if (media) additions.push(media);
        else rejectedFiles += 1;
      }
      if (additions.length) onGalleryChange([...gallery, ...additions]);
      setMessage(rejectedFiles ? `${additions.length} uploaded; ${rejectedFiles} rejected.` : `${additions.length} gallery image${additions.length === 1 ? "" : "s"} uploaded.`);
    } catch (error) {
      if (additions.length) onGalleryChange([...gallery, ...additions]);
      setMessage(error instanceof Error ? error.message : "Some images could not be uploaded.");
    } finally {
      pendingRef.current = null;
      setPendingAction(null);
      onPendingChange?.(false);
    }
  }

  return <section className="space-y-5">
    <div>
      <label className="hud-muted text-sm font-semibold">Cover image</label>
      <div className="mt-3 flex flex-wrap items-start gap-4">
        {cover ? <div className="w-48">
          {cover.url ? <img src={cover.url} alt="Selected project cover preview" className="h-28 w-48 rounded-xl border hud-border-subtle object-cover" /> : <div className="grid h-28 w-48 place-items-center rounded-xl border hud-border-subtle">PREVIEW UNAVAILABLE</div>}
          <button type="button" disabled={pending} className="mt-2 text-sm text-rose-200 underline" onClick={() => onCoverChange(null)}>Remove cover from project</button>
        </div> : <div className="grid h-28 w-48 place-items-center rounded-xl border border-dashed hud-border-panel bg-white/5 text-xs text-cyan-100/60">NO COVER SELECTED</div>}
        <label className="hud-button cursor-pointer" aria-busy={pendingAction === "cover" || undefined}><AsyncActionContent pending={pendingAction === "cover"} pendingLabel="UPLOADING…">{cover ? "REPLACE COVER" : "UPLOAD COVER"}</AsyncActionContent>
          <input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" disabled={pending} onChange={(event) => void chooseCover(event)} />
        </label>
      </div>
      <p className="hud-muted mt-2 text-xs">JPEG, PNG, or WebP · 10 MB maximum. The project title is used as cover alt text.</p>
    </div>

    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><label className="hud-muted text-sm font-semibold">Gallery images</label><p className="hud-muted mt-1 text-xs">Removing an image here unlinks it from this project; it does not delete the stored file.</p></div>
        <label className="hud-button cursor-pointer" aria-busy={pendingAction === "gallery" || undefined}><AsyncActionContent pending={pendingAction === "gallery"} pendingLabel="UPLOADING…">ADD GALLERY IMAGES</AsyncActionContent>
          <input className="sr-only" type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={pending} onChange={(event) => void chooseGallery(event)} />
        </label>
      </div>
      {gallery.length > 0 && <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {gallery.map((image, index) => <li key={image.mediaId} className="hud-panel hud-panel-interactive rounded-xl p-3">
          {image.url ? <img src={image.url} alt="Selected gallery image preview" className="h-36 w-full rounded-lg object-cover" /> : <div className="grid h-36 place-items-center rounded-lg border hud-border-subtle">PREVIEW UNAVAILABLE</div>}
          <label className="mt-3 block text-xs text-cyan-50">Alternative text
            <input className="hud-input mt-1" maxLength={250} value={image.altText} onChange={(event) => onGalleryChange(gallery.map((item, itemIndex) => itemIndex === index ? { ...item, altText: event.target.value } : item))} />
          </label>
          <button type="button" disabled={pending} className="mt-2 text-sm text-rose-200 underline" onClick={() => onGalleryChange(gallery.filter((item) => item.mediaId !== image.mediaId))}>Remove from gallery</button>
        </li>)}
      </ul>}
    </div>
    {pending && <p className="hud-muted text-sm" role="status" aria-live="polite">UPLOADING IMAGE…</p>}
    {message && <p className="text-sm text-rose-200" role="status" aria-live="polite">{message}</p>}
  </section>;
}
