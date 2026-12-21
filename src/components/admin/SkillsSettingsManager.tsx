"use client";

import { useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { normalizeSkillName, skillCatalog } from "@/lib/skills/flow";
import { StatusMessage } from "@/components/admin/AdminHUD";
import AsyncActionContent from "@/components/ui/AsyncActionContent";

export type AdminSkill = {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  proficiency: number | null;
  featured: boolean;
  sortOrder: number;
  isVisible: boolean;
};

type SkillApiResponse = { added?: number; skills?: AdminSkill[]; error?: string };

async function responseJson(response: Response): Promise<SkillApiResponse> {
  const result: unknown = await response.json().catch(() => ({}));
  const body = result && typeof result === "object" ? result as SkillApiResponse : {};
  if (!response.ok) throw new Error(body.error ?? "Skill settings could not be saved.");
  return body;
}

export default function SkillsSettingsManager({ initial }: { initial: AdminSkill[] }) {
  const router = useRouter();
  const [skills, setSkills] = useState(initial);
  const [pending, setPending] = useState<"save" | "bootstrap" | string | null>(null);
  const [message, setMessage] = useState("");
  const [tone, setTone] = useState<"info" | "success" | "error">("info");
  const pendingRef = useRef(false);
  const known = new Set(skills.map((skill) => normalizeSkillName(skill.name)).filter(Boolean));
  const missingCount = skillCatalog.filter((skill) => !known.has(skill.id)).length;

  function update(id: string, patch: Partial<AdminSkill>) {
    setSkills((current) => current.map((skill) => skill.id === id ? { ...skill, ...patch } : skill));
  }

  async function addMissing() {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending("bootstrap");
    setMessage("");
    try {
      const result = await responseJson(await fetch("/api/admin/skills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ADD_MISSING_FLOW_SKILLS" }),
      }));
      setSkills(result.skills ?? []);
      setTone("success");
      setMessage(result.added ? result.added + " missing flow skill(s) added." : "All flow skills already exist.");
      router.refresh();
    } catch (error) {
      setTone("error");
      setMessage(error instanceof Error ? error.message : "Missing skills could not be added.");
    } finally {
      pendingRef.current = false;
      setPending(null);
    }
  }

  async function save() {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending("save");
    setMessage("");
    try {
      await responseJson(await fetch("/api/admin/skills", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skills }),
      }));
      setTone("success");
      setMessage("Skills saved.");
      router.refresh();
    } catch (error) {
      setTone("error");
      setMessage(error instanceof Error ? error.message : "Skill settings could not be saved.");
    } finally {
      pendingRef.current = false;
      setPending(null);
    }
  }

  async function remove(skill: AdminSkill) {
    if (pendingRef.current || !window.confirm("Delete " + skill.name + " from the Skills list?")) return;
    pendingRef.current = true;
    setPending(skill.id);
    setMessage("");
    try {
      await responseJson(await fetch("/api/admin/skills/" + encodeURIComponent(skill.id), { method: "DELETE" }));
      setSkills((current) => current.filter((item) => item.id !== skill.id));
      setTone("success");
      setMessage(skill.name + " removed.");
      router.refresh();
    } catch (error) {
      setTone("error");
      setMessage(error instanceof Error ? error.message : "Skill could not be deleted.");
    } finally {
      pendingRef.current = false;
      setPending(null);
    }
  }

  return <div className="grid gap-5">
    <section className="hud-panel hud-panel-elevated grid gap-3 rounded-2xl p-5 md:flex md:items-center md:justify-between md:p-6">
      <div><h2 className="hud-display text-base">FLOW CATALOG</h2><p className="hud-muted mt-2 text-sm">{skills.length} stored record(s), {missingCount} requested flow skill(s) missing. Existing records are retained; missing canonical records are added only when you activate this action.</p></div>
      <button type="button" className="hud-button hud-button-secondary shrink-0" disabled={pending !== null || missingCount === 0} onClick={addMissing}><AsyncActionContent pending={pending === "bootstrap"} pendingLabel="Adding missing skills...">Add Missing Flow Skills</AsyncActionContent></button>
    </section>
    {skills.length === 0 && <p className="hud-panel hud-muted rounded-xl p-4 text-sm" role="status">No Skill records exist yet. Add the flow catalog above to populate the public section.</p>}
    <div className="grid gap-3">
      {skills.map((skill) => <article key={skill.id} className="hud-panel grid gap-4 rounded-2xl p-4 md:grid-cols-[minmax(150px,.7fr)_minmax(220px,1.3fr)_minmax(100px,.55fr)_100px_auto_auto_auto] md:items-end">
        <div><h3 className="hud-display text-xs">{skill.name}</h3><p className="hud-muted mt-1 text-[10px]">{normalizeSkillName(skill.name) ? "Mapped to flow group" : "Not in requested flow"}</p></div>
        <label className="grid gap-2 text-xs text-cyan-50">Description
          <textarea className="hud-input min-h-16 resize-y" maxLength={220} value={skill.description ?? ""} onChange={(event) => update(skill.id, { description: event.target.value })} />
        </label>
        <label className="grid gap-2 text-xs text-cyan-50">Icon ID<input className="hud-input" maxLength={80} value={skill.icon ?? ""} onChange={(event) => update(skill.id, { icon: event.target.value || null })} /></label>
        <label className="grid gap-2 text-xs text-cyan-50">Order<input className="hud-input" type="number" value={skill.sortOrder} onChange={(event) => update(skill.id, { sortOrder: Number(event.target.value) || 0 })} /></label>
        <label className="grid gap-2 text-xs text-cyan-50">Proficiency<input className="hud-input" type="number" min={0} max={100} value={skill.proficiency ?? ""} onChange={(event) => update(skill.id, { proficiency: event.target.value ? Number(event.target.value) : null })} /></label>
        <label className="flex min-h-11 items-center gap-2 text-xs text-cyan-50"><input className="accent-cyan-300" type="checkbox" checked={skill.isVisible} onChange={(event) => update(skill.id, { isVisible: event.target.checked })} />Public</label>
        <label className="flex min-h-11 items-center gap-2 text-xs text-cyan-50"><input className="accent-cyan-300" type="checkbox" checked={skill.featured} onChange={(event) => update(skill.id, { featured: event.target.checked })} />Featured</label>
        <button type="button" className="hud-button hud-button-danger" disabled={pending !== null} aria-label={"Delete " + skill.name} onClick={() => remove(skill)}><Trash2 size={16} /></button>
      </article>)}
    </div>
    <div className="flex flex-wrap items-center gap-4">
      <button type="button" className="hud-button hud-button-primary" disabled={pending !== null || skills.length === 0} onClick={save}><AsyncActionContent pending={pending === "save"} pendingLabel="Saving skills...">Save Skills</AsyncActionContent></button>
      <StatusMessage tone={tone}>{message}</StatusMessage>
    </div>
  </div>;
}
