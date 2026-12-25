import Link from "next/link";
import Image from "next/image";
import portrait from "@/assets/mayzidpic.jpg";
import type { AboutDetails } from "@/lib/about/schema";

type Props = {
  details: AboutDetails;
  change: (patch: Partial<AboutDetails>) => void;
  upload: (file: File) => void;
  uploading: boolean;
};

function field(label: string, value: string, set: (value: string) => void, maxLength = 160) {
  const props = { className: "hud-input", value, maxLength };
  return <label key={label} className="grid min-w-0 gap-2 text-xs">{label}
    {maxLength > 250
      ? <textarea {...props} rows={4} onChange={event => set(event.target.value)} />
      : <input {...props} onChange={event => set(event.target.value)} />}
  </label>;
}

export default function AboutDetailsEditor({ details: d, change, upload, uploading }: Props) {
  const input = (key: Exclude<keyof AboutDetails, "education" | "photoId" | "showBeyond" | "showTeaser">, label: string, limit?: number) =>
    field(label, d[key], value => change({ [key]: value }), limit);
  const entries = d.education;
  function move(index: number, offset: number) {
    const education = [...entries];
    education.splice(index + offset, 0, ...education.splice(index, 1));
    change({ education });
  }
  return <>
    <h3 className="hud-display text-sm">HOMEPAGE TEASER</h3>
    <label><input type="checkbox" checked={d.showTeaser} onChange={e => change({ showTeaser: e.target.checked })} /> Show below the Banner</label>
    {input("teaserHeading", "Teaser heading", 120)}
    {input("teaserDescription", "Teaser description", 500)}
    {input("teaserLabel", "Button label", 80)}
    <h3 className="hud-display text-sm">PROFILE</h3>
    <div className="flex flex-wrap items-center gap-4">
      <Image width={80} height={100} alt="Selected profile photo" className="h-24 w-20 rounded-xl object-cover"
        unoptimized={!!d.photoId} src={d.photoId ? `/api/admin/projects/media/${d.photoId}` : portrait} />
      <label className="grid min-w-0 gap-2 text-xs">Profile photo · JPEG, PNG or WebP, up to 10 MB
        <input type="file" className="max-w-full" accept="image/jpeg,image/png,image/webp" onChange={event => {
          const file = event.target.files?.[0];
          if (file) upload(file);
          event.target.value = "";
        }} />
      </label>
      {uploading && <span role="status">Uploading…</span>}
      {d.photoId && <button type="button" className="hud-button hud-button-secondary" onClick={() => change({ photoId: null })}>Restore default photo</button>}
    </div>
    <div className="grid gap-4 md:grid-cols-2">
      {input("fullName", "Full name", 120)}{input("title", "Professional title", 120)}
      {input("location", "Public location (city and country only)")}{input("languages", "Languages")}
      {input("focus", "Professional focus", 300)}{input("interests", "Personal interests", 300)}
    </div>
    {input("intro", "Short profile introduction", 600)}
    <Link href="/admin/settings/hero" className="underline">Manage social links and CV in Hero &amp; Social</Link>
    <h3 className="hud-display text-sm">EDUCATION</h3>
    {entries.map((entry, i) => {
      const edit = (patch: Partial<typeof entry>) => change({ education: entries.map((row, j) => i === j ? { ...row, ...patch } : row) });
      return <fieldset className="hud-panel grid min-w-0 gap-4 rounded-xl p-4" key={i}>
        <legend>Education {i + 1}</legend>
        <div className="grid gap-4 md:grid-cols-2">
          {field("Degree or qualification", entry.degree, degree => edit({ degree }))}
          {field("Institution", entry.institution, institution => edit({ institution }), 180)}
          {field("Department or subject", entry.subject, subject => edit({ subject }))}
          {field("Study period", entry.period, period => edit({ period }), 80)}
          {field("Status", entry.status, status => edit({ status }), 80)}
          {field("Description", entry.description, description => edit({ description }), 1000)}
        </div>
        <label><input type="checkbox" checked={entry.visible} onChange={e => edit({ visible: e.target.checked })} /> Show publicly</label>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="hud-button hud-button-secondary" disabled={!i} onClick={() => move(i, -1)}>Move up</button>
          <button type="button" className="hud-button hud-button-secondary" disabled={i === entries.length - 1} onClick={() => move(i, 1)}>Move down</button>
          <button type="button" className="hud-button hud-button-danger" onClick={() => change({ education: entries.filter((_, j) => j !== i) })}>Remove</button>
        </div>
      </fieldset>;
    })}
    <button type="button" className="hud-button hud-button-secondary justify-self-start" disabled={entries.length >= 20}
      onClick={() => change({ education: [...entries, { degree: "", institution: "", subject: "", period: "", status: "", description: "", visible: false }] })}>Add education</button>
    <h3 className="hud-display text-sm">BEYOND CODING</h3>
    <label><input type="checkbox" checked={d.showBeyond} onChange={e => change({ showBeyond: e.target.checked })} /> Show when populated</label>
    {input("beyond", "Beyond coding", 3000)}
    <h3 className="hud-display text-sm">PERSONAL JOURNEY</h3>
    {input("journeyIntro", "Journey introduction", 600)}
    {input("highlight", "Highlighted text", 400)}
    {input("milestones", "Learning milestones", 2000)}
    {input("currentFocus", "Current focus", 1000)}
    {input("goals", "Future goals", 1000)}
  </>;
}
