"use client";

import { memo, useEffect, useMemo, useState, type PointerEvent as ReactPointerEvent } from "react";
import Image from "next/image";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import profilePhoto from "@/assets/mayzidpic.jpg";
import styles from "./HeroVisual.module.css";

type Seg = [cls: keyof typeof COLORS, text: string];

const COLORS = {
  k: "text-[var(--hero-visual-keyword)]",
  s: "text-[var(--hero-visual-string)]",
  f: "text-[var(--hero-visual-function)]",
  p: "text-[var(--hero-visual-property)]",
  o: "text-[var(--hero-visual-punctuation)]",
} as const;

export interface HeroVisualProps {
  name?: string;
  role?: string;
  stack?: string[];
  domain?: string;
  className?: string;
}

const BADGES = [
  { label: "⚛ React", pos: "-top-2 right-[8%]", delay: 0 },
  { label: "▲ Next.js", pos: "top-[36%] -left-3 sm:-left-6", delay: 1.2 },
  { label: "TS TypeScript", pos: "-top-5 left-[14%]", delay: 2.4 },
  { label: "🌊 Tailwind", pos: "bottom-3 left-[2%]", delay: 3.4 },
];

const REVEAL_AT_LINE = [0, 1, 2, 3, 7, 7];
const DEFAULT_STACK = ["Next.js", "React", "TypeScript"];

function HeroVisual({
  name = "Kazi Mayzid",
  role = "Full Stack Developer",
  stack = DEFAULT_STACK,
  domain = "mayzid.dev",
  className = "",
}: HeroVisualProps) {
  const reduce = useReducedMotion();
  const lines = useMemo<Seg[][]>(() => {
    const stackSegs: Seg[] = [];
    stack.forEach((item, index) => {
      if (index) stackSegs.push(["o", ", "]);
      stackSegs.push(["s", `"${item}"`]);
    });
    return [
      [["k", "const"], ["p", " dev"], ["o", " = {"]],
      [["o", "  "], ["p", "name"], ["o", ": "], ["s", `"${name}"`], ["o", ","]],
      [["o", "  "], ["p", "role"], ["o", ": "], ["s", `"${role}"`], ["o", ","]],
      [["o", "  "], ["p", "stack"], ["o", ": ["], ...stackSegs, ["o", "],"]],
      [["o", "};"]],
      [["o", ""]],
      [["k", "export default function"], ["f", " Hero"], ["o", "() {"]],
      [["o", "  "], ["k", "return"], ["o", " <"], ["f", "Portfolio"], ["o", " {...dev} />;"]],
      [["o", "}"]],
    ];
  }, [name, role, stack]);

  const { starts, ends, total } = useMemo(() => {
    const lineStarts: number[] = [];
    const lineEnds: number[] = [];
    let length = 0;
    for (const segments of lines) {
      lineStarts.push(length);
      length += segments.reduce((sum, [, text]) => sum + text.length, 0);
      lineEnds.push(length);
    }
    return { starts: lineStarts, ends: lineEnds, total: length };
  }, [lines]);

  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const done = tick >= total;
    const atBreak = ends.includes(tick);
    const delay = done ? 3800 : atBreak ? 240 : 22 + Math.random() * 30;
    const id = window.setTimeout(() => setTick(done ? 0 : tick + 1), delay);
    return () => window.clearTimeout(id);
  }, [tick, total, ends, reduce]);

  const progress = reduce ? total : tick;
  let active = 0;
  starts.forEach((start, index) => {
    if (start <= progress) active = index;
  });
  const on = (step: number) => progress >= ends[REVEAL_AT_LINE[step]];

  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rotY = useSpring(useTransform(mx, [-0.5, 0.5], [-14, 14]), { stiffness: 120, damping: 18 });
  const rotX = useSpring(useTransform(my, [-0.5, 0.5], [10, -10]), { stiffness: 120, damping: 18 });

  const onMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (reduce) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    mx.set((event.clientX - bounds.left) / bounds.width - 0.5);
    my.set((event.clientY - bounds.top) / bounds.height - 0.5);
  };
  const onLeave = () => {
    mx.set(0);
    my.set(0);
  };
  const fade = (visible: boolean) => ({
    animate: { opacity: visible ? 1 : 0, y: visible ? 0 : 10 },
    transition: { duration: reduce ? 0 : 0.5 },
  });

  return (
    <div onPointerMove={onMove} onPointerLeave={onLeave} className={`${styles.root} ${className}`}>
      <motion.div style={{ rotateX: rotX, rotateY: rotY, transformStyle: "preserve-3d" }} className={styles.scene}>
        <div className={styles.editor}>
          <div className={styles.editorHeader}>
            <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
            <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
            <span className="h-3 w-3 rounded-full bg-[#28c840]" />
            <span className={styles.editorLabel}>Hero.tsx</span>
          </div>
          <pre className={styles.code}>
            {lines.map((segments, lineIndex) => {
              if (lineIndex > active) return null;
              let remaining = Math.max(0, Math.min(progress - starts[lineIndex], ends[lineIndex] - starts[lineIndex]));
              return (
                <div key={lineIndex} className="min-h-[1.7em] whitespace-pre">
                  {segments.map(([color, text], segmentIndex) => {
                    const part = text.slice(0, remaining);
                    remaining = Math.max(0, remaining - text.length);
                    return <span key={segmentIndex} className={COLORS[color]}>{part}</span>;
                  })}
                  {lineIndex === active && <span className={styles.cursor} />}
                </div>
              );
            })}
          </pre>
        </div>

        <motion.div style={{ z: 60 }} className={styles.preview}>
          <div className={styles.previewHeader}>
            <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
            <span className={styles.address}>{domain}</span>
          </div>
          <div className={styles.previewBody}>
            <motion.span {...fade(on(4))} className={styles.live}>● Live</motion.span>
            <motion.div {...fade(on(0))} className={styles.avatar}>
              <Image src={profilePhoto} alt="Kazi Mayzid" width={profilePhoto.width} height={profilePhoto.height} className={styles.avatarImage} />
            </motion.div>
            <motion.div {...fade(on(1))} className={styles.previewName}>{name}</motion.div>
            <motion.div {...fade(on(2))} className={styles.previewRole}>{role}</motion.div>
            <motion.div {...fade(on(3))} className={styles.techList}>
              {stack.map((item) => <b key={item} className={styles.techPill}>{item}</b>)}
            </motion.div>
            <motion.div {...fade(on(5))} className={styles.previewButton}>View my work</motion.div>
          </div>
        </motion.div>

        {BADGES.map((badge) => (
          <motion.span
            key={badge.label}
            style={{ z: 90 }}
            animate={reduce ? undefined : { y: [0, -12, 0] }}
            transition={reduce ? undefined : { duration: 5, repeat: Infinity, ease: "easeInOut", delay: badge.delay }}
            className={`absolute ${badge.pos} ${styles.badge}`}
          >
            {badge.label}
          </motion.span>
        ))}
      </motion.div>
    </div>
  );
}

export default memo(HeroVisual);
