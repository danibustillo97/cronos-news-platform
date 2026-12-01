// Reel Engine v2 — the plan: what each scene shows, says and how long it lasts.
//
// A reel is a timeline of scenes drawn live on a canvas (draw.ts): the same
// plan feeds the in-editor player (preview) and the exporter (video file), so
// what the editor watches is exactly what gets published.
//
// Timing follows the narration: when a scene has an AI voice clip it lasts as
// long as the voice needs (+ a breath); otherwise it lasts long enough to read.

import { describeVisual, fold, insightOf, validateVisual, isBlockingVisualIssue, visualFromSource, getSpec, type Visual } from "@/lib/visual-engine";
import type { ReelSlide } from "../blocks/markdown";
import { insetsFor, type Insets, type Target } from "./platforms";

export interface VoiceWord { t: number; d: number; w: string }
export interface VoiceClip { buffer: AudioBuffer | null; words: VoiceWord[]; duration: number; /** What the voice actually read (after the pronunciation rules). */ spoken?: string }

export type SceneType = "hook" | "text" | "chart" | "outro";

export interface Scene {
  type: SceneType;
  /** On-screen text (hook, text, outro). */
  text: string;
  /** What the AI voice reads. */
  narration: string;
  visual: Visual | null;
  /** The ::: source (fallback chart image for kinds without a native animation). */
  chartSource: string | null;
  photo: string | null;
  /** Kicker over the text ("EL DATO", "CONTEXTO"). */
  beat: string;
  start: number;
  duration: number;
  voice: VoiceClip | null;
}

export interface ReelTeam { id: string; name: string; short: string; crest: string; color: string }

/**
 * How the reel frames the story, from what the story IS:
 * - partido: a match (crónica, previa, final) — two crests, VS.
 * - traspaso: a signing or a rumour — the PLAYER is the star, with his route (from club → to club).
 * - protagonista: everything else — one protagonist, no VS.
 */
export type ReelMode = "partido" | "traspaso" | "protagonista";

export interface ReelStory {
  mode: ReelMode;
  /** The player a transfer story is about (cutout or real photo). */
  player?: { name: string; photo: string | null } | null;
  /** Transfer route. */
  route?: { from: ReelTeam | null; to: ReelTeam | null } | null;
}

export interface ReelPlan {
  scenes: Scene[];
  total: number;
  chip: string;
  teams: ReelTeam[];
  /** Accent (side A), its text-safe ink, and side B. */
  palette: { a: string; b: string };
  sponsor: { name: string; logo: string | null } | null;
  /** Official crests of every other team named in the charts (folded name -> team). */
  crests: Record<string, ReelTeam>;
  /** Real headshots of the players named in fichas / comparisons (folded name -> image URL). */
  faces: Record<string, string>;
  /** Where the platform(s) draw their UI: content stays inside. */
  target: Target;
  safe: Insets;
  story: ReelStory;
}

export interface PlanInput {
  slides: ReelSlide[];
  photos: string[];
  chip?: string;
  teams?: ReelTeam[];
  palette?: { a: string; b: string };
  sponsor?: { name: string; logo: string | null } | null;
  /** Voice per scene (same index as slides), or null where there is none. */
  voices?: (VoiceClip | null)[];
  /** Platform the reel is laid out for (default: safe on all of them). */
  target?: Target;
  /** Resolves any team name to its official crest (the ESPN team directory). */
  crestFor?: (name: string) => ReelTeam | null;
  /** Player headshots already looked up (name -> image URL). */
  faces?: Record<string, string>;
  /** How to frame the story (default: a match when there are two teams). */
  story?: ReelStory;
}

export const BRAND = { a: "#facc15", b: "#38bdf8" };
export const MAX_SCENES = 12;

const BEATS: Record<string, string> = {
  gancho: "", contexto: "CONTEXTO", dato: "EL DATO", comparacion: "CARA A CARA", secuencia: "LA JUGADA",
  desarrollo: "LO QUE PASÓ", impacto: "QUÉ SIGNIFICA", cierre: "",
};

function clean(text: string): string {
  return text.replace(/\*\*|__/g, "").replace(/\s+/g, " ").trim();
}

/** Seconds to read a text on screen (≈ 14 chars/s), 2.6–7 s. */
export function readSeconds(text: string): number {
  return Math.min(7, Math.max(2.6, Math.round((clean(text).length / 14 + 1.1) * 10) / 10));
}

/**
 * What the voice says over a chart when the script gives no line for it: what
 * the chart is about + ONE reading (the NEXUS insight, else the first fact).
 * Short on purpose — the picture carries the numbers; the voice says why they matter.
 */
export function chartNarration(v: Visual): string {
  const blockingIssue = validateVisual(v).find(isBlockingVisualIssue);
  if (blockingIssue) return "Comparación pendiente de corregir. Revisa los valores de cada equipo antes de exportar el reel.";
  const spec = getSpec(v.kind);
  const lead = (v.title && !spec.titleInBody ? v.title : spec.label).replace(/[.:;,\s]+$/, "");
  const reading = insightOf(v) ?? describeVisual(v).split(/(?<=[.!?])\s+/)[0] ?? "";
  const text = reading ? `${lead}. ${reading}` : `${lead}.`;
  return text.length > 190 ? `${text.slice(0, 188).replace(/\s+\S*$/, "")}.` : text;
}

const foldName = (s: string) => fold(s).trim();

/** Players a reel needs a headshot for: the ficha's name and both sides of a comparison. */
export function playersIn(scenes: { visual: Visual | null }[]): string[] {
  const out = new Set<string>();
  for (const sc of scenes) {
    const v = sc.visual;
    if (!v) continue;
    if (v.kind === "ficha" && v.title.trim()) out.add(v.title.trim());
    if (v.kind === "comparativa") for (const side of v.title.split(/\s+(?:vs\.?|versus|contra|frente a)\s+/i)) if (side.trim().split(/\s+/).length >= 2) out.add(side.trim());
  }
  return [...out];
}

/** Team names a chart shows (row labels, "A vs B" titles): candidates for an official crest. */
function namesIn(v: Visual): string[] {
  const out = v.title.split(/\s+(?:vs\.?|versus|contra|frente a|-)\s+/i).filter((x) => x.trim().length > 2);
  const firstCol = ["barras", "racha", "historial", "calendario", "porcentaje", "evolucion"].includes(v.kind);
  for (const r of v.rows) {
    if (firstCol && r[0]) out.push(r[0]);
    if (v.kind === "tabla") out.push(...r.filter((c) => /[a-z]{3}/i.test(c) && !/^\d/.test(c)).slice(0, 1));
    if (v.kind === "historial" || v.kind === "calendario") out.push(...r.slice(1).filter((c) => /[a-z]{3}/i.test(c)));
  }
  return out.map((x) => x.trim()).filter(Boolean);
}

function sceneType(slide: ReelSlide, i: number, n: number): SceneType {
  if (slide.chart) return "chart";
  if (i === 0) return "hook";
  if (i === n - 1) return "outro";
  return "text";
}

export function buildPlan(input: PlanInput): ReelPlan {
  const slides = input.slides.slice(0, MAX_SCENES).filter((s) => s.chart || clean(s.text));
  const photos = input.photos.filter((u) => /^https:\/\//.test(u) || u.startsWith("/"));
  let photoIdx = 0;
  let at = 0;
  const scenes: Scene[] = slides.map((slide, i) => {
    const type = sceneType(slide, i, slides.length);
    const visual = slide.chart ? visualFromSource(slide.chart) : null;
    const text = clean(slide.text);
    // A chart scene says the script's own line for it ("GRÁFICO 2: …") or a short reading of it.
    const blockingIssue = slide.chart && !visual ? "No se puede interpretar el gráfico: revisa el bloque y sus filas." : visual ? validateVisual(visual).find(isBlockingVisualIssue) : undefined;
    const narration = type === "chart"
      ? blockingIssue ? "Gráfico pendiente de corregir. Revisa sus datos antes de generar la narración." : (text || (visual ? chartNarration(visual) : ""))
      : text;
    const voice = input.voices?.[i] ?? null;
    const photo = type === "chart" ? null
      : slide.image !== undefined ? (slide.image || null)
      : photos.length && type !== "outro" ? photos[photoIdx++ % photos.length] : null;
    const base = slide.seconds && slide.seconds > 0 ? Math.min(15, Math.max(1.5, slide.seconds))
      : type === "chart" ? 5.6 : type === "hook" ? Math.max(2.8, readSeconds(text) - 0.6) : readSeconds(text);
    // The voice sets the pace (a manual duration still wins).
    const duration = slide.seconds ? base : voice ? Math.max(type === "hook" ? 2.4 : 2, voice.duration + 0.45) : base;
    const scene: Scene = {
      type, text, narration, visual, chartSource: slide.chart ?? null, photo,
      beat: type === "hook" || type === "outro" ? "" : BEATS[slide.beat ?? ""] ?? (type === "chart" && visual ? getSpec(visual.kind).label.toUpperCase() : ""),
      start: at, duration: Math.round(duration * 100) / 100, voice,
    };
    at += scene.duration;
    return scene;
  });
  const crests: Record<string, ReelTeam> = {};
  if (input.crestFor) {
    for (const sc of scenes) {
      if (!sc.visual) continue;
      for (const name of namesIn(sc.visual)) {
        const key = foldName(name);
        if (crests[key]) continue;
        const team = input.crestFor(name);
        if (team?.crest) crests[key] = team;
      }
    }
  }
  return {
    scenes,
    crests,
    faces: Object.fromEntries(Object.entries(input.faces ?? {}).map(([k, v]) => [foldName(k), v])),
    total: Math.round(at * 100) / 100,
    chip: (input.chip ?? "").trim().toUpperCase().slice(0, 18),
    teams: (input.teams ?? []).slice(0, 2),
    palette: input.palette ?? BRAND,
    sponsor: input.sponsor && (input.sponsor.name.trim() || input.sponsor.logo) ? { name: input.sponsor.name.trim(), logo: input.sponsor.logo } : null,
    target: input.target ?? "todas",
    safe: insetsFor(input.target ?? "todas"),
    story: input.story ?? { mode: (input.teams ?? []).length >= 2 ? "partido" : "protagonista" },
  };
}

/** The scene playing at time t (and its local time). */
export function sceneAt(plan: ReelPlan, t: number): { index: number; scene: Scene; local: number } {
  let index = plan.scenes.findIndex((s) => t < s.start + s.duration);
  if (index < 0) index = plan.scenes.length - 1;
  const scene = plan.scenes[index];
  return { index, scene, local: Math.max(0, t - scene.start) };
}

/** Scene boundaries (seconds), for music cues and the player timeline. */
export function cuts(plan: ReelPlan): number[] {
  return plan.scenes.slice(1).map((s) => s.start);
}

/** Subtitles (.srt) from the voice timings when present, else one cue per scene. */
export function planSrt(plan: ReelPlan): string {
  const time = (s: number) => {
    const ms = Math.max(0, Math.round(s * 1000));
    const p = (n: number, w = 2) => String(n).padStart(w, "0");
    return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
  };
  const cues: [number, number, string][] = [];
  for (const s of plan.scenes) {
    const words = s.voice?.words ?? [];
    if (words.length) {
      for (const chunk of phrases(words)) cues.push([s.start + chunk[0].t, s.start + chunk[chunk.length - 1].t + chunk[chunk.length - 1].d + 0.1, chunk.map((w) => w.w).join(" ")]);
    } else if (s.narration) cues.push([s.start, s.start + s.duration, s.narration]);
  }
  return cues.map(([a, b, text], i) => `${i + 1}\n${time(a)} --> ${time(b)}\n${text}\n`).join("\n");
}

/** Voice words grouped into short subtitle phrases (≤ 6 words, break on punctuation). */
export function phrases(words: VoiceWord[], max = 6): VoiceWord[][] {
  const out: VoiceWord[][] = [];
  let cur: VoiceWord[] = [];
  for (let i = 0; i < words.length; i += 1) {
    cur.push(words[i]);
    const gap = i < words.length - 1 ? words[i + 1].t - (words[i].t + words[i].d) : 0;
    if (cur.length >= max || gap > 0.35 || /[.,;:!?]$/.test(words[i].w)) { out.push(cur); cur = []; }
  }
  if (cur.length) out.push(cur);
  return out;
}
