"use client";

import { useRef, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Facebook, FileText, Globe, Github, Instagram, Link2, Linkedin, Mail, MessageCircle, Plus, Send, Trash2, Twitter, Youtube, type LucideIcon } from "lucide-react";
import whatsappAsset from "@/assets/whatsapp.png";
import AdminSelect from "@/components/admin/ui/AdminSelect";
import ConfirmationDialog from "@/components/admin/ui/ConfirmationDialog";
import { StatusMessage } from "@/components/admin/AdminHUD";
import AsyncActionContent from "@/components/ui/AsyncActionContent";
import { socialPlatforms } from "@/lib/hero-settings/schema";

type CtaSettings = {
  primaryLabel: string;
  primaryVisible: boolean;
  secondaryLabel: string;
  secondaryVisible: boolean;
};
type SocialLink = { id?: string; platform: string; label: string; url: string; isVisible: boolean };
type SocialDraft = SocialLink & { key: string };
type CvMetadata = { id: string; fileName: string; uploadedAt: string; isPublished: boolean; size: number | null } | null;
type Props = { initial: { cta: CtaSettings; cv: CvMetadata; socialLinks: SocialLink[] }; maxUploadBytes: number };

const platformLabels: Record<string, string> = {
  github: "GitHub",
  linkedin: "LinkedIn",
  email: "Email",
  x: "X",
  instagram: "Instagram",
  youtube: "YouTube",
  facebook: "Facebook",
  telegram: "Telegram",
  whatsapp: "WhatsApp",
  website: "Website",
  other: "Other",
};
const platformIcons: Record<string, LucideIcon> = { github: Github, linkedin: Linkedin, email: Mail, x: Twitter, instagram: Instagram, youtube: Youtube, facebook: Facebook, telegram: Send, whatsapp: MessageCircle, website: Globe, other: Link2 };

async function responseMessage(response: Response, fallback: string) {
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error ?? fallback);
  return result;
}

function formattedSize(size: number | null) {
  if (!size) return "Size unavailable";
  return size < 1024 * 1024 ? `${Math.ceil(size / 1024)} KB` : `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function formattedDate(value: string) {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(value));
}

export default function HeroSettingsManager({ initial, maxUploadBytes }: Props) {
  const [cta, setCta] = useState(initial.cta);
  const [socialLinks, setSocialLinks] = useState<SocialDraft[]>(initial.socialLinks.map((link, index) => ({ ...link, key: link.id ?? `initial-${index}` })));
  const [cv, setCv] = useState<CvMetadata>(initial.cv);
  const [pending, setPending] = useState(false);
  const [cvAction, setCvAction] = useState<"upload" | "publish" | "remove" | null>(null);
  const [message, setMessage] = useState("");
  const [tone, setTone] = useState<"info" | "error" | "success">("info");
  const [removeOpen, setRemoveOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const settingsPendingRef = useRef(false);
  const cvPendingRef = useRef(false);
  const hasWhatsAppLink = socialLinks.some((link) => link.platform === "whatsapp");

  function updateLink(index: number, patch: Partial<SocialDraft>) {
    setSocialLinks((current) => current.map((link, row) => row === index ? { ...link, ...patch } : link));
  }

  function reorder(index: number, direction: -1 | 1) {
    const destination = index + direction;
    if (destination < 0 || destination >= socialLinks.length) return;
    setSocialLinks((current) => {
      const next = [...current];
      [next[index], next[destination]] = [next[destination], next[index]];
      return next;
    });
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (settingsPendingRef.current) return;
    settingsPendingRef.current = true;
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/settings/hero", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cta, socialLinks: socialLinks.map(({ key: _key, ...link }) => link) }),
      });
      await responseMessage(response, "Hero settings could not be saved.");
      setTone("success");
      setMessage("Hero buttons and social profiles saved.");
    } catch (error) {
      setTone("error");
      setMessage(error instanceof Error ? error.message : "Hero settings could not be saved.");
    } finally {
      settingsPendingRef.current = false;
      setPending(false);
    }
  }

  async function uploadCv(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (cvPendingRef.current) return;
    const form = event.currentTarget;
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setTone("error");
      setMessage("Choose a PDF file first.");
      return;
    }
    cvPendingRef.current = true;
    setCvAction("upload");
    setMessage("");
    try {
      const response = await fetch("/api/admin/settings/hero/cv", { method: "POST", body: new FormData(form) });
      const result = await responseMessage(response, "CV upload failed.");
      setCv(result.cv);
      form.reset();
      setTone("success");
      setMessage(result.cv.isPublished ? "CV replaced and public availability retained." : "CV uploaded. Preview it, then enable public availability when ready.");
    } catch (error) {
      setTone("error");
      setMessage(error instanceof Error ? error.message : "CV upload failed.");
    } finally {
      cvPendingRef.current = false;
      setCvAction(null);
    }
  }

  async function setPublished(isPublished: boolean) {
    if (!cv || cvPendingRef.current) return;
    cvPendingRef.current = true;
    setCvAction("publish");
    setMessage("");
    try {
      const response = await fetch("/api/admin/settings/hero/cv", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ published: isPublished }),
      });
      await responseMessage(response, "CV availability could not be updated.");
      setCv({ ...cv, isPublished });
      setTone("success");
      setMessage(isPublished ? "CV is now available for public download." : "CV public download is disabled.");
    } catch (error) {
      setTone("error");
      setMessage(error instanceof Error ? error.message : "CV availability could not be updated.");
    } finally {
      cvPendingRef.current = false;
      setCvAction(null);
    }
  }

  async function removeCv() {
    if (cvPendingRef.current) throw new Error("Another CV action is already in progress.");
    cvPendingRef.current = true;
    setCvAction("remove");
    try {
      const response = await fetch("/api/admin/settings/hero/cv", { method: "DELETE" });
      await responseMessage(response, "CV could not be removed.");
      setCv(null);
      setTone("success");
      setMessage("The current CV was removed and is no longer available publicly.");
    } finally {
      cvPendingRef.current = false;
      setCvAction(null);
    }
  }

  return <div className="grid w-full gap-5">
    <form onSubmit={(event) => void saveSettings(event)} className="hud-panel hud-panel-elevated rounded-2xl p-5 md:p-7">
      <div>
        <p className="hud-muted text-[10px] font-bold tracking-[.2em]">PUBLIC HERO</p>
        <h2 className="hud-display mt-2 text-lg">CALL TO ACTION BUTTONS</h2>
        <p className="hud-muted mt-2 text-sm">The primary button always links to the existing Projects section. Contact Me remains unchanged.</p>
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <label className="grid gap-2 text-sm text-cyan-50">Primary button label
          <input className="hud-input" maxLength={48} value={cta.primaryLabel} onChange={(event) => setCta({ ...cta, primaryLabel: event.target.value })} required />
        </label>
        <label className="flex min-h-11 items-center gap-3 self-end text-sm text-cyan-50">
          <input type="checkbox" className="h-4 w-4 accent-cyan-300" checked={cta.primaryVisible} onChange={(event) => setCta({ ...cta, primaryVisible: event.target.checked })} /> Show primary button
        </label>
        <label className="grid gap-2 text-sm text-cyan-50">CV button label
          <input className="hud-input" maxLength={48} value={cta.secondaryLabel} onChange={(event) => setCta({ ...cta, secondaryLabel: event.target.value })} required />
        </label>
        <label className="flex min-h-11 items-center gap-3 self-end text-sm text-cyan-50">
          <input type="checkbox" className="h-4 w-4 accent-cyan-300" checked={cta.secondaryVisible} onChange={(event) => setCta({ ...cta, secondaryVisible: event.target.checked })} /> Show CV button when a published CV exists
        </label>
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t hud-border-subtle pt-5">
        {message ? <StatusMessage tone={tone}>{message}</StatusMessage> : <span className="hud-muted text-xs">Changes to buttons and social profiles save together.</span>}
        <button type="submit" disabled={pending} aria-busy={pending || undefined} className="hud-button"><AsyncActionContent pending={pending} pendingLabel="SAVING…">SAVE HERO SETTINGS</AsyncActionContent></button>
      </div>
    </form>

    <section className="hud-panel hud-panel-elevated rounded-2xl p-5 md:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="hud-muted text-[10px] font-bold tracking-[.2em]">PRIVATE OBJECT STORAGE</p>
          <h2 className="hud-display mt-2 text-lg">CV MANAGEMENT</h2>
          <p className="hud-muted mt-2 text-sm">PDF only. Maximum file size: {formattedSize(maxUploadBytes)}. Uploads are private; only the configured published CV has a public download route.</p>
        </div>
        {cv && <span className={`rounded-full border px-3 py-1 text-xs ${cv.isPublished ? "border-emerald-300/30 text-emerald-200" : "hud-border-subtle hud-muted"}`}>{cv.isPublished ? "PUBLIC DOWNLOAD ON" : "UNPUBLISHED"}</span>}
      </div>
      {cv ? <div className="hud-panel mt-5 grid gap-4 rounded-xl p-4 sm:grid-cols-[1fr_auto] sm:items-center">
        <div className="flex min-w-0 items-center gap-3"><FileText className="shrink-0 text-cyan-200" size={22} /><div className="min-w-0"><p className="truncate text-sm font-semibold text-cyan-50">{cv.fileName}</p><p className="hud-muted mt-1 text-xs">Uploaded {formattedDate(cv.uploadedAt)} · {formattedSize(cv.size)}</p></div></div>
        <div className="flex flex-wrap gap-2">
          <a href="/api/admin/settings/hero/cv/file" target="_blank" rel="noopener noreferrer" className="hud-button hud-button-secondary">PREVIEW</a>
          <a href="/api/admin/settings/hero/cv/file?download=1" className="hud-button hud-button-secondary">DOWNLOAD</a>
          <button type="button" disabled={cvAction !== null} aria-busy={cvAction === "publish" || undefined} onClick={() => void setPublished(!cv.isPublished)} className="hud-button"><AsyncActionContent pending={cvAction === "publish"} pendingLabel="UPDATING…">{cv.isPublished ? "UNPUBLISH" : "PUBLISH"}</AsyncActionContent></button>
          <button type="button" disabled={cvAction !== null} onClick={() => setRemoveOpen(true)} className="hud-button hud-button-danger"><Trash2 size={15} /> REMOVE</button>
        </div>
      </div> : <p className="hud-panel hud-muted mt-5 rounded-xl p-4 text-sm">No CV is configured.</p>}
      <form onSubmit={(event) => void uploadCv(event)} className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <label className="grid gap-2 text-sm text-cyan-50">{cv ? "Replace current CV" : "Upload CV"}
          <input ref={fileRef} name="file" type="file" accept=".pdf,application/pdf" required disabled={cvAction !== null} className="hud-file-control block w-full text-sm" />
        </label>
        <button type="submit" disabled={cvAction !== null} aria-busy={cvAction === "upload" || undefined} className="hud-button"><AsyncActionContent pending={cvAction === "upload"} pendingLabel="UPLOADING…"><Plus size={15} />{cv ? "UPLOAD REPLACEMENT" : "UPLOAD PDF"}</AsyncActionContent></button>
      </form>
      <p className="hud-muted mt-3 text-xs">A replacement keeps the current publication state. A first upload stays unpublished until you enable it above.</p>
      {message && <p className={`mt-3 text-sm ${tone === "error" ? "text-rose-200" : tone === "success" ? "text-emerald-200" : "text-cyan-100"}`} role={tone === "error" ? "alert" : "status"} aria-live={tone === "error" ? "assertive" : "polite"}>{message}</p>}
    </section>

    <form onSubmit={(event) => void saveSettings(event)} className="hud-panel hud-panel-elevated rounded-2xl p-5 md:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="hud-muted text-[10px] font-bold tracking-[.2em]">PUBLIC PROFILE DESTINATIONS</p><h2 className="hud-display mt-2 text-lg">SOCIAL LINKS</h2><p className="hud-muted mt-2 text-sm">Visible profiles appear in the Hero and direct-contact rail. Use a personal https://t.me/username profile for Telegram and https://wa.me/880… for WhatsApp.</p></div>
        <div className="flex flex-wrap gap-2">
        <button type="button" disabled={hasWhatsAppLink} className="hud-button hud-button-secondary" aria-label={hasWhatsAppLink ? "WhatsApp profile already added" : "Add WhatsApp profile"} onClick={() => setSocialLinks((current) => {
          if (current.some((link) => link.platform === "whatsapp")) return current;
          return [...current, { key: crypto.randomUUID(), platform: "whatsapp", label: "WhatsApp", url: "", isVisible: true }];
        })}><Plus size={16} />{hasWhatsAppLink ? "WHATSAPP ADDED" : "ADD WHATSAPP"}</button>
        <button type="button" className="hud-button hud-button-secondary" onClick={() => setSocialLinks((current) => {
          const count = current.filter((link) => link.platform === "github").length;
          return [...current, { key: crypto.randomUUID(), platform: "github", label: count ? `GitHub ${count + 1}` : "GitHub", url: "", isVisible: true }];
        })}><Plus size={16} /> ADD PROFILE</button>
        </div>
      </div>
      <div className="mt-5 grid gap-3">
        {socialLinks.map((link, index) => {
          const Icon = Object.hasOwn(platformIcons, link.platform) ? platformIcons[link.platform] : Link2;
          const options = [
            ...socialPlatforms.map((platform) => ({ value: platform, label: platformLabels[platform] })),
            ...(!socialPlatforms.includes(link.platform as typeof socialPlatforms[number]) ? [{ value: link.platform, label: `${link.platform} (generic icon)` }] : []),
          ];
          return <fieldset key={link.key} className="hud-panel grid min-w-0 gap-3 rounded-xl p-4 lg:grid-cols-[auto_minmax(120px,.7fr)_minmax(140px,.8fr)_minmax(180px,1.5fr)_auto_auto] lg:items-end">
            <legend className="sr-only">Social profile {index + 1}</legend>
            {link.platform === "whatsapp"
              ? <img className="hidden h-5 w-5 object-contain lg:block" src={whatsappAsset.src} alt="" aria-hidden="true" />
              : <Icon className="hidden text-cyan-200 lg:block" size={20} aria-hidden="true" />}
            <AdminSelect label="Platform" value={link.platform} options={options} onValueChange={(platform) => {
              if (!platform) return;
              updateLink(index, { platform, label: link.label === (platformLabels[link.platform] ?? link.platform) ? (platformLabels[platform] ?? platform) : link.label });
            }} />
            <label className="grid gap-2 text-xs text-cyan-50">Accessible label<input className="hud-input" maxLength={80} value={link.label} onChange={(event) => updateLink(index, { label: event.target.value })} required /></label>
            <label className="grid gap-2 text-xs text-cyan-50">{link.platform === "email" ? "Email address" : "Profile URL"}<input className="hud-input" type="text" inputMode={link.platform === "email" ? "email" : "url"} autoCapitalize="none" maxLength={2048} placeholder={link.platform === "email" ? "mailto:name@example.com" : link.platform === "telegram" ? "https://t.me/username" : link.platform === "whatsapp" ? "https://wa.me/88017…" : "https://…"} value={link.url} onChange={(event) => updateLink(index, { url: event.target.value })} required /></label>
            <label className="flex min-h-11 items-center gap-2 text-xs text-cyan-50"><input type="checkbox" className="h-4 w-4 accent-cyan-300" checked={link.isVisible} onChange={(event) => updateLink(index, { isVisible: event.target.checked })} /> Show</label>
            <div className="flex gap-1">
              <button type="button" className="hud-button hud-button-ghost min-h-10 px-2" aria-label={`Move ${link.label || `profile ${index + 1}`} up`} disabled={index === 0} onClick={() => reorder(index, -1)}><ArrowUp size={16} /></button>
              <button type="button" className="hud-button hud-button-ghost min-h-10 px-2" aria-label={`Move ${link.label || `profile ${index + 1}`} down`} disabled={index === socialLinks.length - 1} onClick={() => reorder(index, 1)}><ArrowDown size={16} /></button>
              <button type="button" className="hud-button hud-button-danger min-h-10 px-2" aria-label={`Remove ${link.label || `profile ${index + 1}`} from settings`} onClick={() => setSocialLinks((current) => current.filter((_, row) => row !== index))}><Trash2 size={15} /></button>
            </div>
          </fieldset>;
        })}
        {socialLinks.length === 0 && <p className="hud-panel hud-muted rounded-xl p-4 text-sm">No social profiles are configured. The public Hero will not render an empty social row.</p>}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t hud-border-subtle pt-5">
        {message ? <StatusMessage tone={tone}>{message}</StatusMessage> : <span className="hud-muted text-xs">Saved order controls the public icon row.</span>}
        <button type="submit" disabled={pending} aria-busy={pending || undefined} className="hud-button"><AsyncActionContent pending={pending} pendingLabel="SAVING…">SAVE HERO SETTINGS</AsyncActionContent></button>
      </div>
    </form>

    <ConfirmationDialog
      open={removeOpen}
      title="Remove current CV?"
      description={`This unpublishes and removes ${cv?.fileName ?? "the current CV"} from the public download.`}
      confirmLabel="REMOVE CV"
      pendingLabel="REMOVING CV…"
      successMessage="The current CV was removed."
      onOpenChange={setRemoveOpen}
      onConfirm={removeCv}
    />
  </div>;
}
