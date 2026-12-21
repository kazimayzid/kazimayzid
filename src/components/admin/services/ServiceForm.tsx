"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import AdminSelect from "@/components/admin/ui/AdminSelect";
import AsyncActionContent from "@/components/ui/AsyncActionContent";
import { serviceIconOptions } from "@/components/services/icons";
import { slugifyServiceTitle } from "@/lib/service-schema";
import type { AdminService, ServiceProject } from "@/types/service";
import { useAdminNavigation } from "@/components/admin/AdminHUD";

export default function ServiceForm({ service }: { service: AdminService | null }) {
  const router = useRouter();
  const startNavigation = useAdminNavigation();
  const [title, setTitle] = useState(service?.title ?? "");
  const [slug, setSlug] = useState(service?.slug ?? "");
  const [slugEdited, setSlugEdited] = useState(Boolean(service));
  const [summary, setSummary] = useState(service?.summary ?? "");
  const [icon, setIcon] = useState(service?.icon || "layers");
  const [tier, setTier] = useState<"core" | "supporting">(service?.tier ?? "core");
  const [status, setStatus] = useState<AdminService["status"]>(service?.status ?? "DRAFT");
  const [order, setOrder] = useState(service?.order ?? 0);
  const [offer, setOffer] = useState(service?.detail.offer ?? "");
  const [problems, setProblems] = useState(service?.detail.problems.join("\n") ?? "");
  const [deliverables, setDeliverables] = useState(service?.detail.deliverables.join("\n") ?? "");
  const [technologies, setTechnologies] = useState(service?.detail.technologies.join("\n") ?? "");
  const [projects, setProjects] = useState<ServiceProject[]>(service?.detail.projects ?? []);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const pendingRef = useRef(false);

  const iconOptions = [
    ...serviceIconOptions.map((value) => ({ value, label: value })),
    ...(icon && !serviceIconOptions.includes(icon) ? [{ value: icon, label: `${icon} (fallback icon)` }] : []),
  ];

  function changeTitle(value: string) {
    setTitle(value);
    if (!slugEdited) setSlug(slugifyServiceTitle(value));
  }

  function setProject(index: number, update: Partial<ServiceProject>) {
    setProjects((current) => current.map((project, projectIndex) => projectIndex === index ? { ...project, ...update } : project));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    setMessage("");
    const list = (value: string) => value.split(/[\n,]/).map((item) => item.trim()).filter(Boolean);
    const body = {
      title,
      slug,
      summary,
      icon,
      tier,
      status,
      order,
      detail: {
        offer,
        problems: list(problems),
        deliverables: list(deliverables),
        technologies: list(technologies),
        projects: projects.map((project) => ({
          name: project.name,
          liveUrl: project.liveUrl || undefined,
          repoUrl: project.repoUrl || undefined,
          note: project.note || undefined,
        })).filter((project) => project.name.trim()),
      },
      ...(service ? { expectedUpdatedAt: service.updatedAt } : {}),
    };

    try {
      const response = await fetch(service ? `/api/admin/services/${encodeURIComponent(service.id)}` : "/api/admin/services", {
        method: service ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Service could not be saved.");
      setMessage(service ? "Service saved." : "Service created.");
      startNavigation("/admin/services");
      router.push("/admin/services");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Service could not be saved.");
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  return <form onSubmit={(event) => void submit(event)} className="hud-panel space-y-7 rounded-2xl p-5 md:p-7">
    <fieldset disabled={pending} className="space-y-7 disabled:opacity-80">
      <section>
        <h2 className="hud-display text-xs">SERVICE CONTENT</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="block text-xs text-cyan-50">Title <span aria-hidden="true">*</span>
            <input className="hud-input mt-2" required maxLength={120} value={title} onChange={(event) => changeTitle(event.target.value)} />
          </label>
          <label className="block text-xs text-cyan-50">Slug <span aria-hidden="true">*</span>
            <input className="hud-input mt-2" required maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={slug} onChange={(event) => { setSlugEdited(true); setSlug(event.target.value.toLowerCase()); }} />
            <button type="button" className="mt-2 text-cyan-200 underline" onClick={() => { setSlug(slugifyServiceTitle(title)); setSlugEdited(false); }}>Generate from title</button>
          </label>
          <label className="block text-xs text-cyan-50 md:col-span-2">Summary
            <textarea className="hud-input mt-2 min-h-20 resize-y" maxLength={500} value={summary} onChange={(event) => setSummary(event.target.value)} />
          </label>
          <AdminSelect label="Icon" value={icon} onValueChange={(value) => { if (value) setIcon(value); }} options={iconOptions} />
          <label className="block text-xs text-cyan-50">What I offer
            <textarea className="hud-input mt-2 min-h-28 resize-y" maxLength={10_000} value={offer} onChange={(event) => setOffer(event.target.value)} />
          </label>
        </div>
      </section>

      <section className="border-t hud-border-subtle pt-6">
        <h2 className="hud-display text-xs">SERVICE DETAILS</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="block text-xs text-cyan-50">Problems I can solve
            <textarea className="hud-input mt-2 min-h-28 resize-y" value={problems} onChange={(event) => setProblems(event.target.value)} />
            <span className="hud-muted mt-1 block">One item per line.</span>
          </label>
          <label className="block text-xs text-cyan-50">Key deliverables
            <textarea className="hud-input mt-2 min-h-28 resize-y" value={deliverables} onChange={(event) => setDeliverables(event.target.value)} />
            <span className="hud-muted mt-1 block">One item per line.</span>
          </label>
          <label className="block text-xs text-cyan-50 md:col-span-2">Technologies
            <textarea className="hud-input mt-2 min-h-20 resize-y" value={technologies} onChange={(event) => setTechnologies(event.target.value)} />
            <span className="hud-muted mt-1 block">One item per line.</span>
          </label>
        </div>
      </section>

      <section className="border-t hud-border-subtle pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="hud-display text-xs">RELEVANT PROJECTS</h2><p className="hud-muted mt-2 text-sm">Optional links shown in this service's detail dialog.</p></div>
          <button type="button" className="hud-button hud-button-secondary" onClick={() => setProjects((current) => [...current, { name: "" }])}>ADD PROJECT LINK</button>
        </div>
        <div className="mt-4 grid gap-4">
          {projects.map((project, index) => <fieldset key={index} className="grid min-w-0 gap-3 rounded-xl border hud-border-subtle p-4 md:grid-cols-2">
            <legend className="hud-muted px-2 text-xs">Project {index + 1}</legend>
            <label className="block text-xs text-cyan-50">Name
              <input className="hud-input mt-2" maxLength={120} value={project.name} onChange={(event) => setProject(index, { name: event.target.value })} />
            </label>
            <label className="block text-xs text-cyan-50">Note
              <input className="hud-input mt-2" maxLength={500} value={project.note ?? ""} onChange={(event) => setProject(index, { note: event.target.value })} />
            </label>
            <label className="block text-xs text-cyan-50">Live URL
              <input className="hud-input mt-2" type="url" maxLength={2048} placeholder="https://…" value={project.liveUrl ?? ""} onChange={(event) => setProject(index, { liveUrl: event.target.value })} />
            </label>
            <label className="block text-xs text-cyan-50">Code URL
              <input className="hud-input mt-2" type="url" maxLength={2048} placeholder="https://…" value={project.repoUrl ?? ""} onChange={(event) => setProject(index, { repoUrl: event.target.value })} />
            </label>
            <button type="button" className="justify-self-start text-xs text-rose-200 underline" onClick={() => setProjects((current) => current.filter((_, projectIndex) => projectIndex !== index))}>REMOVE PROJECT LINK</button>
          </fieldset>)}
        </div>
      </section>

      <section className="border-t hud-border-subtle pt-6">
        <h2 className="hud-display text-xs">VISIBILITY & ORDER</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <AdminSelect label="Service tier" value={tier} onValueChange={(value) => { if (value === "core" || value === "supporting") setTier(value); }} options={[{ value: "core", label: "Core service" }, { value: "supporting", label: "Supporting service" }]} />
          <AdminSelect label="Publication" value={status} onValueChange={(value) => { if (value === "DRAFT" || value === "PUBLISHED" || value === "ARCHIVED") setStatus(value); }} options={[{ value: "DRAFT", label: "Draft · hidden" }, { value: "PUBLISHED", label: "Published · visible" }, { value: "ARCHIVED", label: "Archived · hidden" }]} />
          <label className="block text-xs text-cyan-50">Display order
            <input className="hud-input mt-2" type="number" min={0} max={1_000_000} step={1} value={order} onChange={(event) => setOrder(Number(event.target.value))} />
          </label>
        </div>
      </section>
    </fieldset>

    {message && <p className="text-sm text-cyan-100" role="status" aria-live="polite">{message}</p>}
    <div className="flex flex-wrap justify-end gap-3 border-t hud-border-subtle pt-5">
      <Link href="/admin/services" className="hud-button hud-button-secondary">CANCEL</Link>
      <button type="submit" disabled={pending} aria-busy={pending || undefined} className="hud-button"><AsyncActionContent pending={pending} pendingLabel="SAVING…">{service ? "SAVE SERVICE" : "CREATE SERVICE"}</AsyncActionContent></button>
    </div>
  </form>;
}
