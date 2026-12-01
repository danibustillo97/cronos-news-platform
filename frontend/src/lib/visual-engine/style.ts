// Per-article visual identity. Every story gets its own look, decided from
// the story itself (no editor work, no stored HTML changes):
// - Palette: the colours of the teams in the headline (side A = first team
//   named, side B = second). With no team, the story type sets the tone
//   (an injury is not dressed like a record).
// - Skin: the frame of the visuals (card, newspaper, colour band, accent
//   bar, outline). The story type narrows the options and the headline picks
//   one, so two crónicas in a row don't look the same.
// Deterministic: the editor preview and the portal compute the same style
// from the same headline. Applied as CSS variables + data-nx-skin on the
// article body; figure.nx-visual reads them (globals.css).

import { fold } from "./core";
import { readStory, type StoryContext } from "./intel";

export type Skin = "tarjeta" | "prensa" | "bloque" | "acento" | "contorno";

/** A colour safe in all three uses: fill, text on white (≥4.5:1) and soft tint. */
interface Tone { fill: string; ink: string; soft: string }

const TONES = {
  oro: { fill: "#eab308", ink: "#a16207", soft: "#fef9e7" },
  rojo: { fill: "#dc2626", ink: "#b91c1c", soft: "#fef2f2" },
  granate: { fill: "#a50044", ink: "#a50044", soft: "#fdf2f7" },
  azul: { fill: "#2563eb", ink: "#1d4ed8", soft: "#eff6ff" },
  marino: { fill: "#1e3a8a", ink: "#1e3a8a", soft: "#eef2ff" },
  celeste: { fill: "#38bdf8", ink: "#0369a1", soft: "#f0f9ff" },
  verde: { fill: "#16a34a", ink: "#15803d", soft: "#f0fdf4" },
  esmeralda: { fill: "#059669", ink: "#047857", soft: "#ecfdf5" },
  negro: { fill: "#27272a", ink: "#18181b", soft: "#f4f4f5" },
  morado: { fill: "#7c3aed", ink: "#6d28d9", soft: "#f5f3ff" },
  naranja: { fill: "#f97316", ink: "#c2410c", soft: "#fff7ed" },
  turquesa: { fill: "#0d9488", ink: "#0f766e", soft: "#f0fdfa" },
} satisfies Record<string, Tone>;

type ToneName = keyof typeof TONES;

/** Team words (accents/case ignored, whole words) -> their colour. Most specific first. */
const TEAMS: [RegExp, ToneName][] = [
  // Colombia
  [/\batletico nacional\b|\bverdolaga/, "verde"],
  [/\bmillonarios\b|\bembajador/, "azul"],
  [/\bamerica de cali\b|(?<!copa )\bamerica\b|\bescarlata/, "rojo"],
  [/\bindependiente santa fe\b|\bsanta fe\b|\bcardenal/, "rojo"],
  [/\bdeportivo cali\b|\bazucarero/, "verde"],
  [/\bindependiente medellin\b|\bdim\b|\bpoderoso/, "rojo"],
  [/\bjunior\b|\btiburon/, "rojo"],
  [/\bonce caldas\b/, "negro"],
  [/\btolima\b|\bpijao/, "oro"],
  [/\bbucaramanga\b|\bleopardo/, "oro"],
  [/\bpereira\b|\bmatecana/, "oro"],
  [/\bseleccion colombia\b|\bseleccion colombiana\b|\bla tricolor\b|\bcolombia\b/, "oro"],
  // Europe
  [/\breal madrid\b|\bmerengue|\bmadridista/, "morado"],
  [/\bbarcelona\b|\bbarca\b|\bazulgrana|\bblaugrana/, "granate"],
  [/\batletico de madrid\b|\batletico\b|\bcolchoner/, "rojo"],
  [/\bsevilla\b/, "rojo"],
  [/\bbetis\b/, "verde"],
  [/\bvillarreal\b/, "oro"],
  [/\bmanchester city\b|\bcity\b|\bcitizens\b/, "celeste"],
  [/\bmanchester united\b|\bunited\b/, "rojo"],
  [/\bliverpool\b/, "rojo"],
  [/\barsenal\b/, "rojo"],
  [/\bchelsea\b/, "azul"],
  [/\btottenham\b/, "marino"],
  [/\bbayern\b/, "rojo"],
  [/\bdortmund\b/, "oro"],
  [/\bleverkusen\b/, "rojo"],
  [/\bpsg\b|\bparis saint-germain\b/, "marino"],
  [/\bjuventus\b|\bjuve\b/, "negro"],
  [/\binter\b/, "azul"],
  [/\bmilan\b/, "rojo"],
  [/\bnapoles\b|\bnapoli\b/, "celeste"],
  [/\broma\b/, "naranja"],
  [/\bporto\b/, "azul"],
  [/\bbenfica\b/, "rojo"],
  [/\bsporting\b/, "verde"],
  [/\bajax\b/, "rojo"],
  // South America
  [/\bboca juniors\b|\bboca\b|\bxeneize/, "azul"],
  [/\briver plate\b|\briver\b|\bmillonario\b/, "rojo"],
  [/\bflamengo\b/, "rojo"],
  [/\bpalmeiras\b/, "verde"],
  [/\bliga de quito\b/, "marino"],
  [/\bargentina\b|\balbiceleste/, "celeste"],
  [/\bbrasil\b|\bcanarinha/, "verde"],
  [/\buruguay\b|\bcharrua/, "celeste"],
  [/\becuador\b/, "oro"],
  [/\bperu\b/, "rojo"],
  [/\bchile\b/, "rojo"],
  [/\bmexico\b/, "esmeralda"],
  [/\bespana\b/, "rojo"],
];

/** Tone when no team is named: the story type sets the mood. */
const CONTEXT_TONES: Record<StoryContext, ToneName[]> = {
  final: ["oro", "granate", "negro"],
  cronica: ["azul", "oro", "naranja"],
  previa: ["azul", "turquesa", "morado"],
  record: ["oro", "naranja"],
  historica: ["oro", "marino", "morado"],
  fichaje: ["esmeralda", "verde", "turquesa"],
  mercado: ["turquesa", "morado"],
  lesion: ["rojo", "naranja"],
  polemica: ["morado", "negro"],
  clasificacion: ["azul", "marino", "turquesa"],
  tactica: ["verde", "turquesa", "marino"],
  trayectoria: ["oro", "marino"],
  declaraciones: ["negro", "morado"],
  general: ["oro", "azul", "turquesa", "naranja"],
};

/** Frames each story type allows (best fit first). */
const CONTEXT_SKINS: Record<StoryContext, Skin[]> = {
  final: ["bloque", "contorno"],
  cronica: ["bloque", "contorno", "tarjeta"],
  previa: ["tarjeta", "acento", "bloque"],
  record: ["prensa", "bloque", "contorno"],
  historica: ["prensa", "acento", "tarjeta"],
  fichaje: ["acento", "bloque", "tarjeta"],
  mercado: ["acento", "prensa"],
  lesion: ["acento", "tarjeta"],
  polemica: ["contorno", "prensa"],
  clasificacion: ["tarjeta", "contorno", "bloque"],
  tactica: ["contorno", "tarjeta", "acento"],
  trayectoria: ["prensa", "acento"],
  declaraciones: ["prensa", "acento"],
  general: ["tarjeta", "acento", "prensa", "bloque", "contorno"],
};

export const SKIN_LABEL: Record<Skin, string> = {
  tarjeta: "Tarjeta", prensa: "Prensa", bloque: "Banda de color", acento: "Barra lateral", contorno: "Contorno",
};

export interface ArticleStyleInput {
  title: string;
  excerpt?: string;
  paragraphs?: string[];
  tags?: string[];
}

export interface ArticleStyle {
  context: StoryContext;
  skin: Skin;
  /** Tone names, for the editor ("rojo / azul"). */
  tones: [ToneName, ToneName];
  /** True when the colours come from teams named in the story. */
  fromTeams: boolean;
  /** CSS custom properties for the article body. */
  vars: Record<string, string>;
}

/** Small stable hash (FNV-1a) so the same headline always gets the same look. */
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Teams in order of appearance in the text. */
export function teamTones(text: string): ToneName[] {
  const t = fold(text);
  const found: { at: number; tone: ToneName }[] = [];
  let rest = t;
  for (const [re, tone] of TEAMS) {
    const m = rest.match(re);
    if (!m || m.index === undefined) continue;
    found.push({ at: m.index, tone });
    // Blank the match so a shorter alias ("atletico") can't count the same team twice.
    rest = rest.slice(0, m.index) + " ".repeat(m[0].length) + rest.slice(m.index + m[0].length);
  }
  return found.sort((a, b) => a.at - b.at).map((f) => f.tone);
}

/** Side B must read apart from side A. */
const CONTRAST: Record<ToneName, ToneName> = {
  oro: "azul", rojo: "azul", granate: "oro", azul: "naranja", marino: "oro", celeste: "rojo",
  verde: "morado", esmeralda: "rojo", negro: "oro", morado: "oro", naranja: "azul", turquesa: "naranja",
};
const FAMILY: Partial<Record<ToneName, string>> = { rojo: "r", granate: "r", naranja: "r", azul: "b", marino: "b", celeste: "b", verde: "g", esmeralda: "g", turquesa: "g" };
function clash(a: ToneName, b: ToneName): boolean {
  return a === b || (FAMILY[a] !== undefined && FAMILY[a] === FAMILY[b]);
}

export function articleStyle(input: ArticleStyleInput): ArticleStyle {
  const read = readStory({ title: input.title, excerpt: input.excerpt ?? "", paragraphs: input.paragraphs ?? [] });
  const context = read.context;
  const seed = hash(fold(input.title.trim()));
  // Teams: headline first, then tags (the headline order decides A and B).
  const teams = [...teamTones(input.title), ...teamTones((input.tags ?? []).join(" · ")), ...teamTones(input.excerpt ?? "")];
  const fromTeams = teams.length > 0;
  const toneOptions = CONTEXT_TONES[context];
  const a: ToneName = teams[0] ?? toneOptions[seed % toneOptions.length];
  const second = teams.find((t) => !clash(a, t));
  const b: ToneName = second ?? CONTRAST[a];
  const skins = CONTEXT_SKINS[context];
  const skin = skins[(seed >>> 3) % skins.length];
  const A = TONES[a];
  const B = TONES[b];
  return {
    context, skin, tones: [a, b], fromTeams,
    vars: {
      "--nx-art-a": A.fill, "--nx-art-a-ink": A.ink, "--nx-art-a-soft": A.soft,
      "--nx-art-b": B.fill, "--nx-art-b-ink": B.ink,
    },
  };
}

/** Plain text of top-level paragraphs in article HTML (for the story read). */
export function paragraphsOfHtml(html: string, max = 4): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(/<p\b(?![^>]*class="nx-)[^>]*>([\s\S]*?)<\/p>/gi)) {
    const text = m[1].replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
    if (text) out.push(text);
    if (out.length >= max) break;
  }
  return out;
}
