"use client";

import { useRef, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useRouter } from "next/navigation";
import AdminSelect from "@/components/admin/ui/AdminSelect";
import { StatusMessage } from "@/components/admin/AdminHUD";
import AsyncActionContent from "@/components/ui/AsyncActionContent";
import { type FooterNavigationId, type FooterSettings } from "@/lib/footer/schema";

type Props = { settings: FooterSettings; hasStoredSetting: boolean; socialLinkCount: number };

const destinations: Record<FooterNavigationId, { value: string; label: string }[]> = {
  banner: [{ value: "/#banner", label: "Home section" }, { value: "/", label: "Homepage" }],
  about: [{ value: "/#about", label: "About section" }],
  skills: [{ value: "/#skills", label: "Skills section" }],
  projects: [{ value: "/#projects", label: "Projects section" }, { value: "/projects", label: "All projects page" }],
  services: [{ value: "/#services", label: "Services section" }],
  contact: [{ value: "/#contact", label: "Contact section" }],
};

async function readResponse(response: Response) {
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error ?? "Footer settings could not be saved.");
}

export default function FooterSettingsManager({ settings: initial, hasStoredSetting, socialLinkCount }: Props) {
  const router = useRouter();
  const [settings, setSettings] = useState(initial);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [tone, setTone] = useState<"info" | "error" | "success">("info");
  const pendingRef = useRef(false);

  function update<K extends keyof FooterSettings>(key: K, value: FooterSettings[K]) {
    setSettings((current) => ({ ...current, [key]: value }));
  }

  function reorder(index: number, direction: -1 | 1) {
    const to = index + direction;
    if (to < 0 || to >= settings.navigationLinks.length) return;
    const next = [...settings.navigationLinks];
    [next[index], next[to]] = [next[to], next[index]];
    update("navigationLinks", next);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/settings/footer", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      await readResponse(response);
      setTone("success");
      setMessage("Footer settings saved.");
      router.refresh();
    } catch (error) {
      setTone("error");
      setMessage(error instanceof Error ? error.message : "Footer settings could not be saved.");
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  return <form className="grid gap-5" onSubmit={save}>
    {!hasStoredSetting && <p className="hud-panel hud-muted rounded-xl p-3 text-sm" role="status">The footer is using its built-in defaults. Saving adds its configuration to the existing SiteSetting store; no migration is needed.</p>}
    <section className="hud-panel hud-panel-elevated grid gap-4 rounded-2xl p-5 md:p-7">
      <h2 className="hud-display text-lg">GENERAL</h2>
      <Toggle label="Enable the footer" checked={settings.enabled} onChange={(value) => update("enabled", value)} />
      <Toggle label="Show the main footer content" checked={settings.mainVisible} onChange={(value) => update("mainVisible", value)} />
      <label className="grid gap-2 text-xs text-cyan-50">Brand description
        <textarea className="hud-input min-h-24 resize-y" maxLength={240} value={settings.brandDescription} onChange={(event) => update("brandDescription", event.target.value)} />
      </label>
    </section>

    <section className="hud-panel hud-panel-elevated grid gap-4 rounded-2xl p-5 md:p-7">
      <h2 className="hud-display text-lg">CALL TO ACTION</h2>
      <Toggle label="Show the CTA panel" checked={settings.ctaEnabled} onChange={(value) => update("ctaEnabled", value)} />
      <label className="grid gap-2 text-xs text-cyan-50">Heading<input className="hud-input" maxLength={100} value={settings.ctaHeading} onChange={(event) => update("ctaHeading", event.target.value)} /></label>
      <label className="grid gap-2 text-xs text-cyan-50">Description<textarea className="hud-input min-h-20 resize-y" maxLength={240} value={settings.ctaDescription} onChange={(event) => update("ctaDescription", event.target.value)} /></label>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="grid gap-2 text-xs text-cyan-50">Button label<input className="hud-input" maxLength={40} value={settings.ctaButtonLabel} onChange={(event) => update("ctaButtonLabel", event.target.value)} /></label>
        <AdminSelect label="Button destination" value={settings.ctaDestination} onValueChange={(value) => value && update("ctaDestination", value as FooterSettings["ctaDestination"])} options={[
          { value: "/#contact", label: "Contact section" },
          { value: "/#projects", label: "Projects section" },
          { value: "/projects", label: "All projects page" },
          { value: "/#about", label: "About section" },
        ]} />
      </div>
    </section>

    <section className="hud-panel hud-panel-elevated grid gap-4 rounded-2xl p-5 md:p-7">
      <h2 className="hud-display text-lg">QUICK NAVIGATION</h2>
      <Toggle label="Show footer navigation" checked={settings.navigationEnabled} onChange={(value) => update("navigationEnabled", value)} />
      <p className="hud-muted text-sm">Section destinations are restricted to existing public anchors. Use the arrow buttons to change their order.</p>
      <div className="grid gap-3">
        {settings.navigationLinks.map((link, index) => <div key={link.id} className="grid gap-3 rounded-xl border hud-border-subtle p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto_auto] md:items-end">
          <label className="grid gap-2 text-xs text-cyan-50">Label<input className="hud-input" maxLength={40} value={link.label} onChange={(event) => update("navigationLinks", settings.navigationLinks.map((row) => row.id === link.id ? { ...row, label: event.target.value } : row))} /></label>
          <AdminSelect label="Destination" value={link.href} onValueChange={(value) => value && update("navigationLinks", settings.navigationLinks.map((row) => row.id === link.id ? { ...row, href: value } : row))} options={destinations[link.id]} />
          <Toggle label="Visible" checked={link.visible} onChange={(value) => update("navigationLinks", settings.navigationLinks.map((row) => row.id === link.id ? { ...row, visible: value } : row))} />
          <button className="hud-button hud-button-secondary" type="button" aria-label={"Move " + link.label + " up"} disabled={index === 0 || pending} onClick={() => reorder(index, -1)}><ArrowUp size={16} /></button>
          <button className="hud-button hud-button-secondary" type="button" aria-label={"Move " + link.label + " down"} disabled={index === settings.navigationLinks.length - 1 || pending} onClick={() => reorder(index, 1)}><ArrowDown size={16} /></button>
        </div>)}
      </div>
    </section>

    <section className="hud-panel hud-panel-elevated grid gap-4 rounded-2xl p-5 md:p-7">
      <h2 className="hud-display text-lg">CONNECT &amp; COPYRIGHT</h2>
      <Toggle label="Show existing visible Admin-managed social links" checked={settings.socialEnabled} onChange={(value) => update("socialEnabled", value)} />
      <p className="hud-muted text-sm">The footer reads the existing SocialLink records managed in Hero &amp; Social settings. {socialLinkCount} valid visible link(s) are currently available.</p>
      <label className="grid gap-2 text-xs text-cyan-50">Copyright text<input className="hud-input" maxLength={120} value={settings.copyrightText} onChange={(event) => update("copyrightText", event.target.value)} /></label>
      <Toggle label="Show the current year automatically" checked={settings.includeCurrentYear} onChange={(value) => update("includeCurrentYear", value)} />
      <Toggle label="Show design/development credit" checked={settings.creditVisible} onChange={(value) => update("creditVisible", value)} />
      <label className="grid gap-2 text-xs text-cyan-50">Credit text<input className="hud-input" maxLength={100} value={settings.creditText} onChange={(event) => update("creditText", event.target.value)} /></label>
    </section>

    <div className="flex flex-wrap items-center gap-4">
      <button type="submit" className="hud-button hud-button-primary" disabled={pending}><AsyncActionContent pending={pending} pendingLabel="Saving footer...">Save Footer Settings</AsyncActionContent></button>
      <StatusMessage tone={tone}>{message}</StatusMessage>
    </div>
  </form>;
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return <label className="flex min-h-11 items-center gap-3 text-sm text-cyan-50"><input className="accent-cyan-300" type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />{label}</label>;
}
