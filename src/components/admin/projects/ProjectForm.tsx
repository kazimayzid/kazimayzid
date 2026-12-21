"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import ProjectMediaManager, { type ProjectMediaSelection } from "@/components/admin/projects/ProjectMediaManager";
import AdminSelect from "@/components/admin/ui/AdminSelect";
import AsyncActionContent from "@/components/ui/AsyncActionContent";
import { slugifyProjectTitle } from "@/lib/projects/schema";
import { useAdminNavigation } from "@/components/admin/AdminHUD";

type InitialProject = {
  id: string;
  title: string;
  slug: string;
  category: string;
  shortDescription: string | null;
  fullDescription: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  liveUrl: string | null;
  repositoryUrl: string | null;
  tags: string[];
  featured: boolean;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  sortOrder: number;
  updatedAt: string;
  cover: ProjectMediaSelection | null;
  galleryImages: ProjectMediaSelection[];
};

type Props = { project: InitialProject | null };

export default function ProjectForm({ project }: Props) {
  const router = useRouter();
  const startNavigation = useAdminNavigation();
  const [title, setTitle] = useState(project?.title ?? "");
  const [slug, setSlug] = useState(project?.slug ?? "");
  const [category, setCategory] = useState(project?.category ?? "General");
  const [slugEdited, setSlugEdited] = useState(Boolean(project));
  const [shortDescription, setShortDescription] = useState(project?.shortDescription ?? "");
  const [fullDescription, setFullDescription] = useState(project?.fullDescription ?? "");
  const [seoTitle, setSeoTitle] = useState(project?.seoTitle ?? "");
  const [seoDescription, setSeoDescription] = useState(project?.seoDescription ?? "");
  const [liveUrl, setLiveUrl] = useState(project?.liveUrl ?? "");
  const [repositoryUrl, setRepositoryUrl] = useState(project?.repositoryUrl ?? "");
  const [tags, setTags] = useState(project?.tags.join(", ") ?? "");
  const [featured, setFeatured] = useState(project?.featured ?? false);
  const [status, setStatus] = useState(project?.status ?? "DRAFT");
  const [sortOrder, setSortOrder] = useState(project?.sortOrder ?? 0);
  const [cover, setCover] = useState<ProjectMediaSelection | null>(project?.cover ?? null);
  const [gallery, setGallery] = useState<ProjectMediaSelection[]>(project?.galleryImages ?? []);
  const [uploading, setUploading] = useState(false);
  const [pending, setPending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [message, setMessage] = useState("");
  const pendingRef = useRef(false);

  function changeTitle(value: string) {
    setTitle(value);
    if (!slugEdited) setSlug(slugifyProjectTitle(value));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingRef.current || uploading || success) return;
    pendingRef.current = true;
    setPending(true);
    setMessage("");
    const body = {
      title,
      slug,
      category,
      shortDescription,
      fullDescription,
      seoTitle,
      seoDescription,
      liveUrl,
      repositoryUrl,
      tags: tags.split(/[\n,]/).map((tag) => tag.trim()).filter(Boolean),
      featured,
      status,
      sortOrder,
      coverMediaId: cover?.mediaId ?? null,
      galleryImages: gallery.map((image) => ({ mediaId: image.mediaId, altText: image.altText || title })),
      ...(project ? { expectedUpdatedAt: project.updatedAt } : {}),
    };

    try {
      const response = await fetch(project ? `/api/admin/projects/${encodeURIComponent(project.id)}` : "/api/admin/projects", {
        method: project ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Project could not be saved.");
      setSuccess(true);
      setMessage(project ? "Project saved successfully." : "Project created successfully.");
      window.setTimeout(() => {
        startNavigation("/admin/projects");
        router.push("/admin/projects");
        router.refresh();
      }, 450);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Project could not be saved.");
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  return <form onSubmit={(event) => void submit(event)} className="hud-panel space-y-7 rounded-2xl p-5 md:p-7">
    <fieldset disabled={pending || uploading || success} className="space-y-7 disabled:opacity-80">
      <section>
        <h2 className="hud-display text-xs">PROJECT DETAILS</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="block text-xs text-cyan-50">Title <span aria-hidden="true">*</span>
            <input className="hud-input mt-2" required maxLength={120} value={title} onChange={(event) => changeTitle(event.target.value)} />
          </label>
          <label className="block text-xs text-cyan-50">Slug <span aria-hidden="true">*</span>
            <input className="hud-input mt-2" required maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={slug} onChange={(event) => { setSlugEdited(true); setSlug(event.target.value.toLowerCase()); }} />
            <button type="button" className="mt-2 text-cyan-200 underline" onClick={() => { setSlug(slugifyProjectTitle(title)); setSlugEdited(false); }}>Generate from title</button>
          </label>
          <label className="block text-xs text-cyan-50">Category <span aria-hidden="true">*</span>
            <input className="hud-input mt-2" required maxLength={60} value={category} onChange={(event) => setCategory(event.target.value)} placeholder="Web application" />
          </label>
          <label className="block text-xs text-cyan-50 md:col-span-2">Short description
            <textarea className="hud-input mt-2 min-h-24 resize-y" maxLength={500} value={shortDescription} onChange={(event) => setShortDescription(event.target.value)} />
          </label>
          <label className="block text-xs text-cyan-50 md:col-span-2">Full description
            <textarea className="hud-input mt-2 min-h-40 resize-y" maxLength={10_000} value={fullDescription} onChange={(event) => setFullDescription(event.target.value)} />
          </label>
        </div>
      </section>

      <section className="border-t hud-border-subtle pt-6">
        <h2 className="hud-display text-xs">SEARCH & SOCIAL PREVIEW</h2>
        <p className="hud-muted mt-2 text-sm">Optional metadata for search results and link previews. Leave blank to use the project title and short description.</p>
        <div className="mt-4 grid gap-4">
          <label className="block text-xs text-cyan-50">SEO title
            <input className="hud-input mt-2" maxLength={70} value={seoTitle} onChange={(event) => setSeoTitle(event.target.value)} placeholder="Uses project title when empty" />
            <span className="hud-muted mt-1 block">Up to 70 characters.</span>
          </label>
          <label className="block text-xs text-cyan-50">SEO description
            <textarea className="hud-input mt-2 min-h-24 resize-y" maxLength={320} value={seoDescription} onChange={(event) => setSeoDescription(event.target.value)} placeholder="Uses the short description when empty" />
            <span className="hud-muted mt-1 block">Up to 320 characters.</span>
          </label>
        </div>
      </section>

      <section className="border-t hud-border-subtle pt-6">
        <h2 className="hud-display text-xs">PROJECT LINKS & TECHNOLOGIES</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="block text-xs text-cyan-50">Live project URL
            <input className="hud-input mt-2" type="url" maxLength={2048} value={liveUrl} onChange={(event) => setLiveUrl(event.target.value)} placeholder="https://example.com" />
          </label>
          <label className="block text-xs text-cyan-50">GitHub repository URL
            <input className="hud-input mt-2" type="url" maxLength={2048} value={repositoryUrl} onChange={(event) => setRepositoryUrl(event.target.value)} placeholder="https://github.com/owner/repository" />
          </label>
          <label className="block text-xs text-cyan-50 md:col-span-2">Technologies / tech stack
            <textarea className="hud-input mt-2 min-h-20 resize-y" value={tags} onChange={(event) => setTags(event.target.value)} placeholder="React, Tailwind CSS, Neon" />
            <span className="hud-muted mt-1 block">Separate labels with commas or new lines.</span>
          </label>
        </div>
      </section>

      <section className="border-t hud-border-subtle pt-6">
        <h2 className="hud-display text-xs">PROJECT IMAGES</h2>
        <div className="mt-4"><ProjectMediaManager cover={cover} gallery={gallery} onCoverChange={setCover} onGalleryChange={setGallery} onPendingChange={setUploading} /></div>
      </section>

      <section className="border-t hud-border-subtle pt-6">
        <h2 className="hud-display text-xs">PUBLISHING & DISPLAY</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3 sm:items-end">
          <AdminSelect
            label="Publication status"
            value={status}
            onValueChange={(value) => { if (value) setStatus(value as typeof status); }}
            options={[
              { value: "DRAFT", label: "Draft" },
              { value: "PUBLISHED", label: "Published" },
              { value: "ARCHIVED", label: "Archived" },
            ]}
          />
          <label className="block text-xs text-cyan-50">Display order
            <input className="hud-input mt-2" type="number" min={0} max={1_000_000} step={1} value={sortOrder} onChange={(event) => setSortOrder(Number(event.target.value))} />
          </label>
          <label className="flex min-h-12 items-center gap-3 text-sm text-cyan-50">
            <input type="checkbox" checked={featured} onChange={(event) => setFeatured(event.target.checked)} className="h-4 w-4 accent-cyan-300" />
            Featured project
          </label>
        </div>
      </section>
    </fieldset>

    {message && <p className={`text-sm ${success ? "text-emerald-200" : "text-rose-200"}`} role={success ? "status" : "alert"} aria-live={success ? "polite" : "assertive"}>{message}</p>}
    <div className="flex flex-wrap justify-end gap-3 border-t hud-border-subtle pt-5">
      <Link href="/admin/projects" className="hud-button hud-button-secondary">CANCEL</Link>
      <button type="submit" disabled={pending || uploading || success} aria-busy={pending || undefined} className="hud-button"><AsyncActionContent pending={pending} pendingLabel="SAVING…">{uploading ? "WAIT FOR IMAGE UPLOAD…" : success ? "SAVED" : project ? "SAVE PROJECT" : status === "PUBLISHED" ? "CREATE & PUBLISH" : "CREATE DRAFT"}</AsyncActionContent></button>
    </div>
  </form>;
}
