// Reel intelligence: turns a story into an audiovisual SCRIPT, not a summary.
//
// 1. Classifies the story (resultado, fichaje, lesión, previa, análisis,
//    polémica, general) from its own words and charts.
// 2. Picks only the charts that carry that kind of story (a scoreboard for a
//    result, a streak for a preview…), never "all of them".
// 3. Writes beats — gancho, contexto, dato, desarrollo, impacto, cierre —
//    skipping any beat the article has no material for. Every factual line
//    is taken from the article (sentences, chart data); only the closing
//    question is ours, and it states no fact.
// 4. Derives subtitles (.srt), per-platform captions and the music mood.

import { plainText, type Block } from "./blockModel";
import type { ParsedReel, ReelSlide } from "./markdown";
import {
  compareRows, describeVisual, fold, scoreboard, sides, tableParts, visualFromSource, VISUAL_LABEL,
  type Visual, type VisualKind,
} from "./visuals";
import { articleCharts, REEL_MAX_SLIDES } from "./reel";
import { visualSourceFromHtml } from "./visuals";
import { moodFor, type MusicMood } from "../capsules/reelMusic";

export type StoryType = "resultado" | "fichaje" | "lesion" | "previa" | "analisis" | "polemica" | "general";
export type Beat = "gancho" | "contexto" | "dato" | "comparacion" | "secuencia" | "desarrollo" | "impacto" | "cierre";

export const STORY_LABEL: Record<StoryType, string> = {
  resultado: "Resultado", fichaje: "Fichaje", lesion: "Lesión", previa: "Previa", analisis: "Análisis", polemica: "Polémica", general: "Noticia",
};
export const BEAT_LABEL: Record<Beat, string> = {
  gancho: "Gancho", contexto: "Contexto", dato: "Dato", comparacion: "Comparación", secuencia: "Secuencia", desarrollo: "Desarrollo", impacto: "Impacto", cierre: "Cierre",
};

export interface StoryInput {
  title: string;
  excerpt: string;
  blocks: Block[];
  tags: string[];
}

const SIGNALS: [StoryType, RegExp][] = [
  ["lesion", /\b(lesion|lesionad|parte medico|rotura|ligamento|desgarro|baja por|quirofano|operad|recuperacion|molestia)/],
  ["polemica", /\b(polemic|var\b|arbitr|denuncia|sancion|escandalo|acusa|investigacion|protesta|reclamo|expulsion)/],
  ["fichaje", /\b(fichaje|ficha|traspaso|firma|refuerzo|renov|contrato|cedido|cesion|llega a|nuevo jugador|clausula|oferta)/],
  ["previa", /\b(previa|donde ver|a que hora|horario|alineacion(es)? probable|como ver|se enfrenta|recibe a|visita a|duelo ante|jornada de hoy)/],
  ["resultado", /\b(gano|vencio|golea|goleo|derrota|empato|empate|remonto|triunfo|victoria|cayo|vence|gana|pierde)\b|\d+\s*-\s*\d+/],
  ["analisis", /\b(analisis|por que|claves|datos|estadistic|rendimiento|radiografia|tactic|comparativa|numeros)/],
];

/** What kind of story this is: charts first (a scoreboard means a result), then the words. */
export function classifyStory(input: StoryInput): StoryType {
  const kinds = new Set(articleCharts(input.blocks).map((c) => visualFromSource(c)?.kind));
  const head = fold(`${input.title} ${input.excerpt}`);
  for (const [type, re] of SIGNALS) if (re.test(head)) {
    // "Previa" headlines often carry "vs" scores of past games: a racha/no-marcador keeps it a preview.
    if (type === "resultado" && kinds.has("racha") && !kinds.has("marcador")) return "previa";
    return type;
  }
  if (kinds.has("marcador")) return "resultado";
  if (kinds.has("racha")) return "previa";
  const body = fold(input.blocks.filter((b) => b.type === "paragraph").slice(0, 4).map((b) => plainText((b as { html: string }).html)).join(" "));
  for (const [type, re] of SIGNALS) if (re.test(body)) return type;
  return kinds.has("comparativa") || kinds.has("barras") || kinds.has("tabla") ? "analisis" : "general";
}

/** Which chart kinds tell each kind of story, best first. "clave" is text, not data: last resort. */
const CHART_PRIORITY: Record<StoryType, VisualKind[]> = {
  resultado: ["marcador", "flujo", "destacado", "comparativa", "porcentaje", "campo", "cifras", "tabla", "barras"],
  fichaje: ["destacado", "cifras", "evolucion", "cronologia", "comparativa", "barras"],
  lesion: ["destacado", "cronologia", "cifras", "racha"],
  previa: ["racha", "comparativa", "tabla", "destacado", "cifras", "barras"],
  analisis: ["comparativa", "evolucion", "barras", "distribucion", "destacado", "campo", "porcentaje", "cifras", "tabla", "racha"],
  polemica: ["cronologia", "flujo", "destacado", "cifras", "comparativa"],
  general: ["destacado", "cifras", "evolucion", "barras", "comparativa", "distribucion", "tabla", "cronologia", "porcentaje", "racha", "marcador", "flujo"],
};

/** Charts that earn a slide, best first, at most `max`. Rows beyond what fits a 9:16 frame don't disqualify (the slide trims). */
export function pickCharts(type: StoryType, charts: string[], max = 3): string[] {
  const parsed = charts.map((source) => ({ source, v: visualFromSource(source) })).filter((c): c is { source: string; v: Visual } => !!c.v);
  const order = CHART_PRIORITY[type];
  const ranked = parsed
    .filter((c) => order.includes(c.v.kind))
    .sort((a, b) => order.indexOf(a.v.kind) - order.indexOf(b.v.kind));
  const picked: string[] = [];
  const kinds = new Set<VisualKind>();
  for (const c of ranked) {
    if (picked.length >= max) break;
    if (kinds.has(c.v.kind) && c.v.kind !== "comparativa") continue; // one of each, except duels
    picked.push(c.source);
    kinds.add(c.v.kind);
  }
  if (!picked.length) {
    const keys = parsed.find((c) => c.v.kind === "clave");
    if (keys) picked.push(keys.source);
  }
  return picked;
}

function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).replace(/\s+\S*$/, "")}…` : t;
}

function sentences(text: string): string[] {
  return text.replace(/\s+/g, " ").match(/[^.!?]+[.!?]+(?=\s|$)|[^.!?]+$/g)?.map((s) => s.trim()).filter((s) => s.length > 12) ?? [];
}

const SMALL = new Set(["de", "del", "la", "el", "los", "las", "y", "en", "a", "al", "por", "con", "para", "su", "sus", "un", "una", "que"]);

/** Headline -> a punchier hook: its first clause, at most 7 words, never the whole headline. */
function headlineHook(title: string): string {
  const clause = title.split(/[:;—–(]|,\s|\s-\s/)[0].trim();
  let words = clause.split(/\s+/).filter(Boolean).slice(0, 7);
  while (words.length > 2 && SMALL.has(fold(words[words.length - 1]))) words = words.slice(0, -1);
  const hook = words.join(" ").replace(/[.!?]+$/, "");
  return fold(hook) === fold(title.replace(/[.!?]+$/, "")) && words.length > 4 ? words.slice(0, 5).join(" ") : hook;
}

/** One spoken-style line that states what a chart shows (subtitles, accessibility). */
export function describeChart(source: string): string {
  const v = visualFromSource(source);
  if (!v) return "";
  switch (v.kind) {
    case "marcador": { const s = scoreboard(v); return `${s.home[0]} ${s.home[1]}, ${s.away[0]} ${s.away[1]}.`; }
    case "destacado": return `${v.rows[0][0]} ${v.rows[0][1]}`.trim();
    case "cifras": return v.rows.slice(0, 2).map(([n, l]) => `${n} ${l}`).join(". ") + ".";
    case "comparativa": {
      const [a, b] = sides(v.title);
      const r = compareRows(v)[0];
      return `${r.label}: ${a} ${r.a}, ${b} ${r.b}.`;
    }
    case "barras": return `${v.title ? `${v.title}: ` : ""}${v.rows[0][0]} lidera con ${v.rows[0][1]}.`;
    case "porcentaje": return v.rows.slice(0, 2).map(([l, n]) => `${l}: ${n}${n.includes("%") ? "" : "%"}`).join(". ") + ".";
    case "racha": return v.rows.map(([team, form]) => `${team}: ${form}`).join(". ") + ".";
    case "tabla": { const { rows } = tableParts(v); const top = rows[0]; return `${v.title ? `${v.title}: ` : ""}${top.length > 2 ? top[1] : top[0]} es líder.`; }
    case "cronologia": return v.rows.slice(0, 2).map(([when, what]) => `${when}: ${what}`).join(". ") + ".";
    case "clave": return v.rows.slice(0, 2).map(([p]) => p).join(". ") + ".";
    default: return describeVisual(v); // engine kinds (evolución, flujo, campo, distribución…)
  }
}

/** The strongest number for the hook: a "destacado" chart, else a scoreboard. Never invented. */
function dataHook(charts: string[]): string | null {
  for (const source of charts) {
    const v = visualFromSource(source);
    if (v?.kind === "destacado") {
      const [value, label] = v.rows[0];
      const short = label.split(/[:;,.]/)[0].trim().split(/\s+/).slice(0, 6).join(" ");
      return `${value} ${short}`.trim();
    }
  }
  for (const source of charts) {
    const v = visualFromSource(source);
    if (v?.kind === "marcador") { const s = scoreboard(v); return `${s.home[0]} ${s.home[1]}-${s.away[1]} ${s.away[0]}`; }
  }
  return null;
}

const IMPACT_CUES = /\b(lo que significa|significa|clave|consecuencia|queda|quedan|depende|podria|podrian|por eso|asi|obliga|pone en|en juego|se juega|deja a|lider|eliminad|clasific|record|historic)/;

const CLOSERS: Record<StoryType, string> = {
  resultado: "¿Fue justo el resultado? Te leemos en comentarios",
  fichaje: "¿Buen fichaje o no? Te leemos",
  lesion: "¿Quién debe reemplazarlo? Opina",
  previa: "¿Quién gana? Deja tu marcador",
  analisis: "¿Estás de acuerdo con los números?",
  polemica: "¿Fue la decisión correcta: sí o no? Te leemos",
  general: "¿A favor o en contra? Te leemos en comentarios",
};

/** Story -> reel script with beats, one thread in article order. Adapts length to the material (3–11 slides). */
export function buildStoryReel(input: StoryInput, type: StoryType = classifyStory(input)): ParsedReel & { type: StoryType } {
  const charts = articleCharts(input.blocks);
  const chosen = pickCharts(type, charts, 3);
  const paragraphs = input.blocks.filter((b) => b.type === "paragraph").map((b) => plainText((b as { html: string }).html)).filter(Boolean);
  const used = new Set<string>([fold(input.title)]);
  const take = (text: string | undefined | null, max = 200): string | null => {
    if (!text) return null;
    const line = clip(text, max);
    const key = fold(line);
    if (used.has(key) || [...used].some((u) => u.length > 20 && (u.includes(key) || key.includes(u)))) return null;
    used.add(key);
    return line;
  };

  const slides: (ReelSlide & { beat: Beat })[] = [];
  // 1. GANCHO: the strongest number, else the headline's first clause.
  const hook = take(dataHook(chosen) ?? headlineHook(input.title), 70) ?? take(headlineHook(input.title), 70) ?? clip(input.title, 70);
  slides.push({ text: hook, beat: "gancho" });

  // 2. CONTEXTO: what happened (the lead), never the headline again.
  const leadSentences = sentences(input.excerpt || paragraphs[0] || "");
  const context = take(leadSentences[0]);
  if (context) slides.push({ text: context, beat: "contexto" });

  // 3. The story in the article's own order. Each chart is introduced by the
  // sentence that sets it up (the paragraph right before it in the article),
  // so what the voice says is what the screen shows next — one thread, no jumps.
  const chosenSet = new Set(chosen);
  let lastParagraph = "";
  let shown = 0;
  for (const block of input.blocks) {
    if (slides.length >= REEL_MAX_SLIDES - 3) break;
    if (block.type === "paragraph") { lastParagraph = plainText((block as { html: string }).html); continue; }
    if (block.type !== "raw") continue;
    const source = visualSourceFromHtml((block as { html: string }).html);
    if (!source || !chosenSet.has(source)) continue;
    const options = sentences(lastParagraph);
    // The setup line: the paragraph before the chart; if it was already said, the next unsaid fact.
    const setup = take(options.find((x) => /\d/.test(x)) ?? options[0])
      ?? paragraphs.flatMap(sentences).filter((x) => /\d/.test(x)).map((x) => take(x)).find(Boolean) ?? null;
    if (setup) slides.push({ text: setup, beat: "desarrollo" });
    const kind = visualFromSource(source)?.kind;
    const beat: Beat = !shown ? "dato" : kind === "comparativa" || kind === "evolucion" || kind === "barras" ? "comparacion"
      : kind === "flujo" || kind === "cronologia" ? "secuencia" : "desarrollo";
    slides.push({ text: "", chart: source, beat });
    shown += 1;
  }
  // 4. More facts, in article order, until the reel passes the minute that platforms pay for
  // (≈ 9 slides with voice). Only sentences that carry a number: data, never filler.
  const facts = paragraphs.flatMap(sentences).filter((x) => /\d/.test(x));
  for (const fact of facts) {
    if (slides.length >= 9) break;
    const line = take(fact);
    if (line) slides.push({ text: line, beat: "desarrollo" });
  }

  // 5. IMPACTO: a sentence that says why it matters (consequence words), if the article has one.
  const impact = paragraphs.flatMap(sentences).find((s) => IMPACT_CUES.test(fold(s)) && !used.has(fold(clip(s, 200))));
  const impactLine = take(impact);
  if (impactLine) slides.push({ text: impactLine, beat: "impacto" });

  // 6. CIERRE: a question (no facts in it).
  slides.push({ text: CLOSERS[type], beat: "cierre" });

  return { type, slides: slides.slice(0, REEL_MAX_SLIDES), caption: platformCaptions(input, type).tiktok };
}

/** Music mood that fits the story type; the words decide when the type is neutral. */
export function moodForStory(type: StoryType, input: StoryInput): MusicMood {
  const text = `${input.title} ${input.excerpt}`;
  if (type === "lesion") return "drama";
  if (type === "polemica" || type === "previa") return "tension";
  if (type === "resultado") {
    const m = moodFor(text);
    return m === "noticia" ? "epica" : m;
  }
  if (type === "analisis") return "noticia";
  return moodFor(text);
}

function hashtag(tag: string): string {
  const clean = tag.normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9ñÑ ]/g, "").trim();
  return clean ? `#${clean.split(/\s+/).map((w) => w[0].toUpperCase() + w.slice(1)).join("")}` : "";
}

export interface PlatformCaptions { tiktok: string; instagram: string; facebook: string; youtube: string; x: string }

/** Captions per platform. Hashtags come only from the story's own tags + the brand (+ #Shorts on YouTube). */
export function platformCaptions(input: StoryInput, type: StoryType): PlatformCaptions {
  const tags = [...new Set(input.tags.map(hashtag).filter(Boolean))];
  const lead = sentences(input.excerpt || "")[0] ?? "";
  const hook = headlineHook(input.title);
  const tiktokTags = [...tags.slice(0, 4), "#NexusNews"].join(" ");
  const tiktok = clip(`${hook}. ${lead}`.replace(/\.\s*\./, "."), 150 - tiktokTags.length - 1) + ` ${tiktokTags}`;
  const instagram = [
    input.title,
    "",
    lead,
    "",
    `${CLOSERS[type]} 👇`,
    "Nota completa en nexusnews.info (enlace en la bio).",
    "",
    [...tags.slice(0, 8), "#NexusNews"].join(" "),
  ].filter((line, i, all) => !(line === "" && all[i - 1] === "")).join("\n").trim();
  const youtube = [
    clip(input.title, 95),
    "",
    lead,
    "Más en nexusnews.info",
    "",
    ["#Shorts", ...tags.slice(0, 3)].join(" "),
  ].join("\n").trim();
  // Facebook takes links in the post (no "link in bio"); X has 280 characters, two hashtags at most.
  const facebook = [input.title, "", lead, "", `${CLOSERS[type]} 👇`, "Nota completa: https://www.nexusnews.info", "", [...tags.slice(0, 3), "#NexusNews"].join(" ")]
    .filter((line, i, all) => !(line === "" && all[i - 1] === "")).join("\n").trim();
  const xTags = [...tags.slice(0, 1), "#NexusNews"].join(" ");
  const x = `${clip(`${hook}. ${lead}`.replace(/\.\s*\./, "."), 280 - xTags.length - 2)} ${xTags}`.trim();
  return { tiktok: tiktok.trim(), instagram, facebook, youtube, x };
}

function srtTime(seconds: number): string {
  const ms = Math.round(seconds * 1000);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const r = ms % 1000;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(r).padStart(3, "0")}`;
}

/** SubRip subtitles: one cue per slide, timed like the video; chart slides read their data aloud. */
export function reelSrt(slides: ReelSlide[], durations: number[]): string {
  let t = 0;
  const cues: string[] = [];
  slides.forEach((slide, i) => {
    const text = slide.chart ? describeChart(slide.chart) : slide.text.trim();
    const start = t;
    t += durations[i] ?? 0;
    if (!text) return;
    cues.push(`${cues.length + 1}\n${srtTime(start)} --> ${srtTime(t)}\n${text}`);
  });
  return cues.join("\n\n") + "\n";
}

/** Short label of a chart for the editor list. */
export function chartLabel(source: string): string {
  const v = visualFromSource(source);
  return v ? `${VISUAL_LABEL[v.kind]}${v.title ? ` · ${v.title}` : ""}` : "Gráfico";
}

