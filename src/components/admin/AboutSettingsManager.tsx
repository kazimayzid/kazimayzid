"use client";

import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { StatusMessage } from "@/components/admin/AdminHUD";
import AboutDetailsEditor from "./AboutDetailsEditor";
import AsyncActionContent from "@/components/ui/AsyncActionContent";
import {
  ABOUT_MAX_HEADING_LENGTH,
  ABOUT_MAX_PARAGRAPHS,
  ABOUT_MAX_PARAGRAPH_LENGTH,
  ABOUT_MAX_SECTION_LABEL_LENGTH,
  defaultDetails,
  type AboutDetails,
  type AboutContent,
  type AboutMutationIntent,
  type AboutPublicationState,
} from "@/lib/about/schema";

type Props = {
  content: AboutContent;
  publicationState: AboutPublicationState;
  hasStoredSetting: boolean;
};

async function readResponse(response: Response) {
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error ?? "About content could not be saved.");
  return result as Props;
}

function publicationLabel(state: AboutPublicationState, hasStoredSetting: boolean) {
  if (!hasStoredSetting) return "EXISTING CONTENT FALLBACK";
  if (state === "PUBLISHED_WITH_DRAFT") return "PUBLISHED · DRAFT EDITS SAVED";
  return state === "PUBLISHED" ? "PUBLISHED" : "DRAFT · USING PUBLIC FALLBACK";
}

export default function AboutSettingsManager(initial: Props) {
  const router = useRouter();
  const [content, setContent] = useState(initial.content);
  const [publicationState, setPublicationState] = useState(initial.publicationState);
  const [hasStoredSetting, setHasStoredSetting] = useState(initial.hasStoredSetting);
  const [pending, setPending] = useState<AboutMutationIntent | null>(null);
  const [message, setMessage] = useState("");
  const [tone, setTone] = useState<"info" | "error" | "success">("info");
  const pendingRef = useRef(false);

  const [uploading, setUploading] = useState(false);

  function change(patch: Partial<AboutDetails>) {
    setContent(current => ({ ...current, details: { ...(current.details ?? defaultDetails), ...patch } }));
  }

  async function upload(file: File) {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setUploading(true);
    setMessage("");
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/admin/projects/media", { method: "POST", body });
      const result = await response.json();
      if (!response.ok || !result.media?.id) throw new Error(result.error || "Upload failed.");
      change({ photoId: result.media.id });
      setTone("info");
      setMessage("Photo uploaded. Publish to show it on the About page.");
    } catch (error) {
      setTone("error");
      setMessage(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setUploading(false);
      pendingRef.current = false;
    }
  }

  function updateParagraph(index: number, paragraph: string) {
    setContent((current) => ({
      ...current,
      paragraphs: current.paragraphs.map((value, row) => row === index ? paragraph : value),
    }));
  }

  function reorderParagraph(index: number, direction: -1 | 1) {
    setContent((current) => {
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= current.paragraphs.length) return current;
      const paragraphs = [...current.paragraphs];
      [paragraphs[index], paragraphs[nextIndex]] = [paragraphs[nextIndex], paragraphs[index]];
      return { ...current, paragraphs };
    });
  }

  async function save(intent: AboutMutationIntent) {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending(intent);
    setMessage("");
    try {
      const response = await fetch("/api/admin/settings/about", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intent, content }),
      });
      const saved = await readResponse(response);
      setContent(saved.content);
      setPublicationState(saved.publicationState);
      setHasStoredSetting(saved.hasStoredSetting);
      setTone("success");
      setMessage(intent === "PUBLISH"
        ? "About content is now published."
        : intent === "UNPUBLISH"
          ? "The saved About content is now a draft; the existing public fallback is shown."
          : "Draft saved. Public content is unchanged.");
      router.refresh();
    } catch (error) {
      setTone("error");
      setMessage(error instanceof Error ? error.message : "About content could not be saved.");
    } finally {
      pendingRef.current = false;
      setPending(null);
    }
  }

  return <div className="grid gap-5">
    <section className="hud-panel hud-panel-elevated grid gap-5 rounded-2xl p-5 md:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="hud-muted text-[10px] font-bold tracking-[.2em]">PUBLIC SITE CONTENT</p>
          <h2 className="hud-display mt-2 text-lg">ABOUT ME</h2>
          <p className="hud-muted mt-2 max-w-2xl text-sm">Edit the homepage teaser and full About page together. Public text is displayed as plain text.</p>
        </div>
        <span className="rounded-full border hud-border-subtle px-3 py-1 text-[10px] font-semibold tracking-wider text-cyan-100">{publicationLabel(publicationState, hasStoredSetting)}</span>
      </div>

      {!hasStoredSetting && <p className="hud-panel hud-muted rounded-xl p-3 text-sm" role="status">The existing About text is currently serving as the safe public fallback. Save a draft or publish to store your changes.</p>}

      <fieldset disabled={uploading || pending !== null} className="grid min-w-0 gap-5">
      <AboutDetailsEditor details={content.details ?? defaultDetails} change={change} upload={upload} uploading={uploading} />
      <div className="grid gap-4 md:grid-cols-2">
        <label className="grid gap-2 text-xs text-cyan-50">Section label (profile)
          <input className="hud-input" value={content.sectionLabel} maxLength={ABOUT_MAX_SECTION_LABEL_LENGTH} onChange={(event) => setContent((current) => ({ ...current, sectionLabel: event.target.value }))} />
        </label>
        <label className="grid gap-2 text-xs text-cyan-50">Section heading (journey)
          <input className="hud-input" value={content.heading} maxLength={ABOUT_MAX_HEADING_LENGTH} onChange={(event) => setContent((current) => ({ ...current, heading: event.target.value }))} />
        </label>
      </div>

      <section aria-labelledby="about-paragraphs-heading" className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h3 id="about-paragraphs-heading" className="hud-display text-sm">BIOGRAPHY PARAGRAPHS</h3><p className="hud-muted mt-1 text-xs">Paragraph order is the public display order. Line breaks are preserved.</p></div>
          <button type="button" className="hud-button hud-button-secondary" disabled={content.paragraphs.length >= ABOUT_MAX_PARAGRAPHS} onClick={() => setContent((current) => ({ ...current, paragraphs: [...current.paragraphs, ""] }))}><Plus size={15} /> ADD PARAGRAPH</button>
        </div>
        <div className="grid gap-3">
          {content.paragraphs.map((paragraph, index) => <fieldset key={index} className="hud-panel grid min-w-0 gap-3 rounded-xl p-4 sm:grid-cols-[minmax(0,1fr)_auto]">
            <legend className="sr-only">Biography paragraph {index + 1}</legend>
            <label className="grid gap-2 text-xs text-cyan-50">Paragraph {index + 1}
              <textarea className="hud-input min-h-32 resize-y leading-relaxed" value={paragraph} maxLength={ABOUT_MAX_PARAGRAPH_LENGTH} onChange={(event) => updateParagraph(index, event.target.value)} aria-describedby={`about-paragraph-count-${index}`} />
              <span id={`about-paragraph-count-${index}`} className="hud-muted text-right text-[10px]">{paragraph.length.toLocaleString()} / {ABOUT_MAX_PARAGRAPH_LENGTH.toLocaleString()}</span>
            </label>
            <div className="flex items-start gap-1 sm:flex-col">
              <button type="button" className="hud-button hud-button-ghost min-h-10 px-2" aria-label={`Move paragraph ${index + 1} up`} disabled={index === 0} onClick={() => reorderParagraph(index, -1)}><ArrowUp size={16} /></button>
              <button type="button" className="hud-button hud-button-ghost min-h-10 px-2" aria-label={`Move paragraph ${index + 1} down`} disabled={index === content.paragraphs.length - 1} onClick={() => reorderParagraph(index, 1)}><ArrowDown size={16} /></button>
              <button type="button" className="hud-button hud-button-danger min-h-10 px-2" aria-label={`Delete paragraph ${index + 1}`} onClick={() => setContent((current) => ({ ...current, paragraphs: current.paragraphs.filter((_, row) => row !== index) }))}><Trash2 size={15} /></button>
            </div>
          </fieldset>)}
          {content.paragraphs.length === 0 && <p className="hud-panel hud-muted rounded-xl p-4 text-sm">Add at least one paragraph before saving or publishing.</p>}
        </div>
      </section>

      </fieldset>
      <div className="flex flex-wrap items-center justify-between gap-4 border-t hud-border-subtle pt-5">
        {message ? <StatusMessage tone={tone}>{message}</StatusMessage> : <span className="hud-muted text-xs">Draft saves do not change the public About section.</span>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="hud-button hud-button-secondary" disabled={uploading || pending !== null} aria-busy={pending === "DRAFT" || undefined} onClick={() => void save("DRAFT")}><AsyncActionContent pending={pending === "DRAFT"} pendingLabel="SAVING DRAFT…">SAVE DRAFT</AsyncActionContent></button>
          {hasStoredSetting && publicationState !== "DRAFT" && <button type="button" className="hud-button hud-button-danger" disabled={uploading || pending !== null} aria-busy={pending === "UNPUBLISH" || undefined} onClick={() => void save("UNPUBLISH")}><AsyncActionContent pending={pending === "UNPUBLISH"} pendingLabel="UNPUBLISHING…">UNPUBLISH</AsyncActionContent></button>}
          <button type="button" className="hud-button" disabled={uploading || pending !== null} aria-busy={pending === "PUBLISH" || undefined} onClick={() => void save("PUBLISH")}><AsyncActionContent pending={pending === "PUBLISH"} pendingLabel="PUBLISHING…">PUBLISH</AsyncActionContent></button>
        </div>
      </div>
    </section>
  </div>;
}
