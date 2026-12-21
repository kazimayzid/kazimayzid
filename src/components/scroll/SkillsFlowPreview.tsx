"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { IconType } from "react-icons";
import * as Si from "react-icons/si";
import { RiOpenaiFill } from "react-icons/ri";
import { TbApi, TbBolt, TbBug, TbMessageCode, TbRoute, TbShieldCheck, TbSql, TbUsersGroup } from "react-icons/tb";
import { useReducedMotion } from "motion/react";
import { skillCatalog, skillGroups, type SkillFlowItem } from "@/lib/skills/flow";

type SkillIcon = { Icon: IconType; color: string };
type SkillResult = { status: "ready" | "error"; skills: SkillFlowItem[] };

const brandIcons: Record<string, SkillIcon> = {
  html5: { Icon: Si.SiHtml5, color: "#e34f26" }, css3: { Icon: Si.SiCss, color: "#663399" },
  javascript: { Icon: Si.SiJavascript, color: "#d4a900" }, typescript: { Icon: Si.SiTypescript, color: "#3178c6" },
  react: { Icon: Si.SiReact, color: "#149eca" }, "nextjs-app-router": { Icon: Si.SiNextdotjs, color: "" },
  "tailwind-css": { Icon: Si.SiTailwindcss, color: "#06b6d4" }, "shadcn-ui": { Icon: Si.SiShadcnui, color: "" },
  redux: { Icon: Si.SiRedux, color: "#764abc" }, "react-hook-form": { Icon: Si.SiReacthookform, color: "#ec5990" },
  zod: { Icon: Si.SiZod, color: "#3e67b1" }, "better-auth": { Icon: Si.SiBetterauth, color: "" },
  "google-oauth": { Icon: Si.SiGoogle, color: "#4285f4" }, nodejs: { Icon: Si.SiNodedotjs, color: "#5fa04e" },
  expressjs: { Icon: Si.SiExpress, color: "" }, "postgres-neon": { Icon: Si.SiPostgresql, color: "#4169e1" },
  "prisma-orm": { Icon: Si.SiPrisma, color: "" }, mongodb: { Icon: Si.SiMongodb, color: "#47a248" },
  mongoose: { Icon: Si.SiMongoose, color: "#c0392b" }, claude: { Icon: Si.SiClaude, color: "#d97757" },
  chatgpt: { Icon: RiOpenaiFill, color: "" }, codex: { Icon: RiOpenaiFill, color: "" },
  gemini: { Icon: Si.SiGooglegemini, color: "#4f7cf7" }, figma: { Icon: Si.SiFigma, color: "#f24e1e" },
  git: { Icon: Si.SiGit, color: "#f05032" }, github: { Icon: Si.SiGithub, color: "" },
  vercel: { Icon: Si.SiVercel, color: "" }, docker: { Icon: Si.SiDocker, color: "#2496ed" },
  firebase: { Icon: Si.SiFirebase, color: "#dd8a00" },
};

const genericIcons: Record<string, IconType> = {
  code: TbMessageCode, palette: Si.SiCss, braces: Si.SiTypescript, atom: Si.SiReact, layers: Si.SiNextdotjs,
  wind: Si.SiTailwindcss, component: Si.SiShadcnui, boxes: Si.SiPrisma, "list-checks": TbApi,
  "shield-check": TbShieldCheck, "key-round": TbApi, "lock-keyhole": Si.SiGoogle, "users-round": TbUsersGroup,
  server: Si.SiNodedotjs, route: TbRoute, workflow: TbBolt, webhook: TbApi, database: TbSql,
  "message-square-text": TbMessageCode, sparkles: RiOpenaiFill, terminal: TbBolt, bug: TbBug,
  "pen-tool": Si.SiFigma, "git-branch": Si.SiGit, github: Si.SiGithub, cloud: Si.SiVercel,
  container: Si.SiDocker, flame: Si.SiFirebase,
};

const iconColors: Record<string, string> = {
  "server-side-validation": "#8b5cf6", rbac: "#8b5cf6", "nextjs-server-actions": "#10b981",
  "nextjs-route-handlers": "#10b981", "restful-apis": "#10b981", sql: "#4169e1",
  "prompt-engineering": "#d946ef", "ai-assisted-coding-debugging": "#d946ef",
};

const stages: Array<{ key: "frontend" | "auth-security" | "backend" | "data"; title: string; note: string; hue: string; next: string }> = [
  { key: "frontend", title: "Interface", note: "What people see and use", hue: "#06b6d4", next: "Request" },
  { key: "auth-security", title: "Trust checks", note: "Who is asking, and is the input valid?", hue: "#8b5cf6", next: "Allowed" },
  { key: "backend", title: "Server logic", note: "APIs and business rules", hue: "#10b981", next: "Query" },
  { key: "data", title: "Data", note: "ORMs and databases", hue: "#3b82f6", next: "" },
];

function buildJourney(skills: SkillFlowItem[]) {
  const byId = new Map(skills.map((skill) => [skill.id, skill]));
  const start = "nextjs-app-router";
  const end = "postgres-neon";
  if (!byId.has(start) || !byId.has(end)) return [];
  const previous = new Map<string, string | null>([[start, null]]);
  const queue = [start];
  for (let index = 0; index < queue.length && !previous.has(end); index += 1) {
    for (const relatedId of byId.get(queue[index])?.relatedSkillIds ?? []) {
      if (byId.has(relatedId) && !previous.has(relatedId)) {
        previous.set(relatedId, queue[index]);
        queue.push(relatedId);
      }
    }
  }
  if (!previous.has(end)) return [];
  const journey: SkillFlowItem[] = [];
  for (let id: string | null = end; id; id = previous.get(id) ?? null) {
    const skill = byId.get(id);
    if (!skill) return [];
    journey.unshift(skill);
  }
  return journey;
}

function getIcon(skill: SkillFlowItem): SkillIcon {
  const defaultIcon = skillCatalog.find((entry) => entry.id === skill.id)?.icon;
  const configuredIcon = skill.icon && skill.icon !== defaultIcon ? genericIcons[skill.icon] : undefined;
  const brand = brandIcons[skill.id];
  return { Icon: configuredIcon ?? brand?.Icon ?? genericIcons[skill.icon] ?? TbApi, color: configuredIcon ? "" : brand?.color || iconColors[skill.id] || "" };
}

function SectionContent({ result }: { result: SkillResult }) {
  const root = useRef<HTMLDivElement>(null);
  const elements = useRef(new Map<string, HTMLButtonElement>());
  const reduceMotion = useReducedMotion();
  const [hover, setHover] = useState<string | null>(null);
  const [pin, setPin] = useState<string | null>(null);
  const [paths, setPaths] = useState<string[]>([]);
  const [step, setStep] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const skills = result.skills;
  const journey = useMemo(() => buildJourney(skills), [skills]);
  const touring = step >= 0 && step < journey.length;
  const last = journey.length - 1;
  const active = touring ? journey[step]?.id : hover ?? pin;
  const skill = skills.find((item) => item.id === active);
  const linkedIds = touring ? journey.slice(0, step).map((item) => item.id) : skill?.relatedSkillIds ?? [];
  const linkedSet = new Set(linkedIds);
  const related = linkedIds.map((id) => skills.find((item) => item.id === id)).filter((item): item is SkillFlowItem => Boolean(item));
  const linkKey = linkedIds.join("|");
  const skillKey = skills.map((item) => item.id).join("|");
  const groupSkills = (predicate: (item: SkillFlowItem) => boolean) => skills.filter(predicate);
  const grouped = {
    design: groupSkills((item) => item.id === "figma"),
    language: groupSkills((item) => item.id === "javascript" || item.id === "typescript"),
    ship: groupSkills((item) => item.groupId === "build-ship" && item.id !== "figma"),
    ai: groupSkills((item) => item.groupId === "ai-assisted"),
  };

  useEffect(() => {
    if (!playing || !touring || reduceMotion) return;
    const timer = setTimeout(() => {
      if (step < last) setStep((current) => current + 1);
      else setPlaying(false);
    }, 2600);
    return () => clearTimeout(timer);
  }, [playing, reduceMotion, step, last, touring]);

  useEffect(() => {
    if (!touring || !active) return;
    elements.current.get(active)?.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
  }, [active, reduceMotion, touring]);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    let frame = 0;
    const draw = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!active) {
          setPaths([]);
          return;
        }
        const base = element.getBoundingClientRect();
        const center = (id: string) => {
          const node = elements.current.get(id);
          if (!node) return null;
          const rect = node.getBoundingClientRect();
          return [rect.left - base.left + rect.width / 2, rect.top - base.top + rect.height / 2] as const;
        };
        const pairs: Array<[string, string]> = touring
          ? journey.slice(0, step + 1).slice(1).map((item, index) => [journey[index]?.id ?? "", item.id])
          : related.map((item) => [active, item.id]);
        setPaths(pairs.flatMap(([from, to]) => {
          const start = center(from);
          const end = center(to);
          if (!start || !end) return [];
          const [x, y] = start;
          const [a, b] = end;
          return [Math.abs(a - x) > 60 ? `M${x},${y} C${(x + a) / 2},${y} ${(x + a) / 2},${b} ${a},${b}` : `M${x},${y} C${x - 70},${y} ${a - 70},${b} ${a},${b}`];
        }));
      });
    };
    draw();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(draw);
    observer?.observe(element);
    for (const node of elements.current.values()) observer?.observe(node);
    window.addEventListener("resize", draw);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", draw);
    };
  }, [active, journey, linkKey, related, skillKey, step, touring]);

  const go = (next: number) => {
    setPlaying(false);
    setHover(null);
    setPin(null);
    setStep(Math.max(0, Math.min(last, next)));
  };

  const toggle = () => {
    if (!journey.length) return;
    if (reduceMotion) {
      setHover(null);
      setPin(null);
      setStep(!touring || step === last ? 0 : Math.min(last, step + 1));
      return;
    }
    if (playing) {
      setPlaying(false);
      return;
    }
    setHover(null);
    setPin(null);
    if (!touring || step === last) setStep(0);
    setPlaying(true);
  };

  const nodes = (items: SkillFlowItem[]) => items.map((item) => {
    const { Icon, color } = getIcon(item);
    const selected = pin === item.id;
    const isActive = active === item.id;
    const dimmed = Boolean(active && linkedSet.size && !isActive && !linkedSet.has(item.id));
    const label = skillGroups.find((group) => group.id === item.groupId)?.title ?? "Skill";
    return <button
      key={item.id}
      type="button"
      data-skill={item.id}
      aria-label={`${item.name}, ${label}`}
      aria-pressed={selected}
      ref={(node) => { if (node) elements.current.set(item.id, node); else elements.current.delete(item.id); }}
      onPointerEnter={(event) => { if (event.pointerType === "mouse") setHover(item.id); }}
      onPointerLeave={(event) => { if (event.pointerType === "mouse" && document.activeElement !== event.currentTarget) setHover(null); }}
      onFocus={() => setHover(item.id)}
      onBlur={() => setHover((current) => current === item.id ? null : current)}
      onClick={() => { setPlaying(false); setStep(-1); setHover(null); setPin((current) => current === item.id ? null : item.id); }}
      className={`flex min-h-11 min-w-0 items-center gap-2 rounded-xl border bg-white/80 px-2.5 py-1.5 text-left text-[13px] transition motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500 dark:bg-slate-900/80 ${isActive ? "border-blue-500 ring-2 ring-blue-500 shadow-[0_0_22px_rgba(59,130,246,0.45)]" : "border-slate-900/10 dark:border-white/10"} ${dimmed ? "opacity-35" : ""}`}
    >
      <Icon aria-hidden className="h-[18px] w-[18px] shrink-0" style={{ color: color || "currentColor" }} />
      <span className="min-w-0 break-words">{item.name}</span>
    </button>;
  });

  const glass = "rounded-2xl border border-slate-900/10 bg-white/55 backdrop-blur-xl dark:border-white/10 dark:bg-slate-800/45";
  const muted = "text-[13px] text-slate-600 dark:text-slate-400";
  const control = "min-h-11 rounded-xl border border-slate-900/10 px-4 disabled:opacity-40 dark:border-white/10";
  const band = (items: SkillFlowItem[], title: string, note: string, id: string) => <div key={id} className={`${glass} mt-3 grid gap-3 p-4 lg:grid-cols-[220px_1fr] lg:items-center`}>
    <div><h3 className="font-semibold">{title}</h3><p className={muted}>{note}</p></div>
    <div className="flex flex-wrap gap-2">{items.length ? nodes(items) : <p className={muted}>No visible skills in this group.</p>}</div>
  </div>;

  return <section id="skills" aria-labelledby="skills-title" onKeyDown={(event) => {
    if (event.key === "Escape") { setPlaying(false); setStep(-1); setHover(null); setPin(null); }
  }} className="mx-auto max-w-6xl px-4 py-16 text-slate-900 dark:text-slate-100">
    <style>{"@keyframes skill-dash{to{stroke-dashoffset:-12}}"}</style>
    <h2 id="skills-title" className="text-3xl font-bold sm:text-4xl">How I build full-stack apps</h2>
    <p className={`${muted} mb-7 mt-2`}>Press play to follow a sign-in through my stack, or select any tool to see what it works with.</p>

    {result.status === "error" && <p role="status" className={`${glass} mb-3 p-4 ${muted}`}>Admin-managed skill records could not be loaded. Please try again later.</p>}
    <div className="relative" ref={root}>
      {band(grouped.design, "Design first", "Plan the experience", "design")}
      <div className="mx-auto h-6 w-0.5 animate-pulse bg-slate-400/60 motion-reduce:animate-none" aria-hidden="true" />
      <div className="flex flex-col lg:flex-row">
        {stages.map((stage) => {
          const items = skills.filter((item) => item.groupId === stage.key && !(stage.key === "frontend" && (item.id === "javascript" || item.id === "typescript")));
          return <div key={stage.key} className="flex min-w-0 flex-col lg:flex-1 lg:flex-row">
            <div className={`${glass} min-w-0 flex-1 border-t-4 p-3.5`} style={{ borderTopColor: stage.hue }}>
              <h3 className="font-semibold">{stage.title}</h3><p className={muted}>{stage.note}</p>
              <div className="mt-3.5 flex flex-wrap gap-2 lg:flex-col lg:flex-nowrap">{items.length ? nodes(items) : <p className={muted}>No visible skills in this stage.</p>}</div>
            </div>
            {stage.next && <div className="flex h-11 shrink-0 items-center justify-center gap-1 text-xs lg:h-auto lg:w-14 lg:flex-col" style={{ color: stage.hue }}><span>{stage.next}</span><span aria-hidden="true" className="h-6 w-0.5 animate-pulse bg-current motion-reduce:animate-none lg:h-0.5 lg:w-full" /></div>}
          </div>;
        })}
      </div>
      <p className={`${muted} my-3 text-center`}>Responses travel back to the interface as data, updated UI or a clear error.</p>
      {band(grouped.language, "Across the stack", "Languages behind the application", "languages")}
      {band(grouped.ship, "Ship and run", "Version, package, deploy", "ship")}
      {band(grouped.ai, "AI-assisted support", "Helps across the whole process", "ai")}
      <svg aria-hidden="true" focusable="false" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
        {paths.map((path, index) => <path key={`${index}-${path}`} d={path} className="fill-none stroke-blue-500 opacity-75 [stroke-dasharray:6_6] [stroke-width:1.5] motion-safe:animate-[skill-dash_1s_linear_infinite]" />)}
      </svg>
    </div>

    <div className={`${glass} sticky bottom-3 mt-3 !bg-white/90 px-4 py-3 text-sm dark:!bg-slate-900/90`}>
      <div className="grid min-h-12 content-center gap-0.5" aria-live="polite">
        {touring ? <><strong>Step {step + 1} of {journey.length}: {journey[step]?.name}</strong><span>{journey[step]?.description}</span></> : skill ? <><strong>{skill.name}</strong><span>{skill.description}</span><small className={muted}>Works with {related.map((item) => item.name).join(", ") || "no mapped skills yet"}</small></> : <span>{journey.length ? "Watch how a sign-in moves through the app." : "Select a skill to explore it. The walkthrough needs visible connected skills."}</span>}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {touring && <button type="button" className={control} onClick={() => go(step - 1)} disabled={step === 0}>Back</button>}
        <button type="button" className="min-h-11 min-w-24 rounded-xl bg-blue-600 px-4 font-semibold text-white disabled:opacity-40" onClick={toggle} disabled={!journey.length}>{playing ? "Pause" : step === last ? "Replay" : "Play"}</button>
        {touring && <><button type="button" className={control} onClick={() => go(step + 1)} disabled={step === last}>Next</button><button type="button" className={control} onClick={() => { setPlaying(false); setStep(-1); }}>Exit</button></>}
      </div>
    </div>
  </section>;
}

export default function SkillsFlowPreview({ result }: { result: SkillResult }) {
  return <SectionContent result={result} />;
}
