// Real crests and official colours for the article visuals.
//
// The directory comes from the backend (/api/sports/teams, ESPN data: 360+
// clubs and national teams). Nothing here is invented: a team we can't
// recognise keeps the article's palette and no crest.
//
// - findTeams(text): teams named in a headline, in order (side A, side B).
// - matchTeam(name): the team behind a visual's side name ("Millonarios").
// - teamTone(team): a palette that is safe as fill, as text on white and as tint.
// - dressVisuals(root): every chart that names teams wears their crests and
//   colours (scoreboard, duel, head-to-head, odds, xG, match flow…).

// Through the index: every kind must be registered before a visual is parsed.
import { fold, visualFromSource, sides, scoreboard, type Visual } from "./index";

export interface Team {
  id: string;
  name: string;
  short: string;
  abbr: string;
  location: string;
  logo: string;
  logoDark: string;
  color: string | null;
  alt: string | null;
  league: string;
}

export interface TeamTone { fill: string; ink: string; soft: string }

/** Spanish names, nicknames and press shorthand -> ESPN display name. */
const ALIASES: Record<string, string> = {
  // Colombia
  "nacional": "Atlético Nacional", "atletico nacional": "Atlético Nacional", "verdolaga": "Atlético Nacional", "verdolagas": "Atlético Nacional",
  "millos": "Millonarios", "embajadores": "Millonarios",
  "america": "América de Cali", "america de cali": "América de Cali", "la mechita": "América de Cali", "escarlatas": "América de Cali",
  "santa fe": "Independiente Santa Fe", "cardenales": "Independiente Santa Fe",
  "medellin": "Independiente Medellín", "dim": "Independiente Medellín", "el poderoso": "Independiente Medellín",
  "deportivo cali": "Deportivo Cali", "azucareros": "Deportivo Cali",
  "junior": "Atlético Junior", "atletico junior": "Atlético Junior", "tiburones": "Atlético Junior",
  "tolima": "Deportes Tolima", "pijaos": "Deportes Tolima",
  "once caldas": "Once Caldas", "bucaramanga": "Atlético Bucaramanga", "pereira": "Deportivo Pereira",
  "seleccion colombia": "Colombia", "seleccion colombiana": "Colombia", "la tricolor": "Colombia",
  // Europe
  "barca": "Barcelona", "fc barcelona": "Barcelona", "azulgrana": "Barcelona",
  "atletico de madrid": "Atlético Madrid", "atletico madrid": "Atlético Madrid", "atleti": "Atlético Madrid",
  "merengues": "Real Madrid", "bayern munich": "Bayern Munich", "bayern de munich": "Bayern Munich", "bayern": "Bayern Munich",
  "inter de milan": "Internazionale", "inter": "Internazionale", "milan": "AC Milan", "ac milan": "AC Milan",
  "napoles": "Napoli", "juve": "Juventus", "psg": "Paris Saint-Germain", "paris saint germain": "Paris Saint-Germain",
  "city": "Manchester City", "united": "Manchester United", "spurs": "Tottenham Hotspur", "tottenham": "Tottenham Hotspur",
  "dortmund": "Borussia Dortmund", "leverkusen": "Bayer Leverkusen",
  // National teams
  "brasil": "Brazil", "espana": "Spain", "alemania": "Germany", "francia": "France", "inglaterra": "England",
  "italia": "Italy", "paises bajos": "Netherlands", "holanda": "Netherlands", "estados unidos": "United States",
  "belgica": "Belgium", "croacia": "Croatia", "marruecos": "Morocco", "japon": "Japan", "corea del sur": "South Korea",
  "suiza": "Switzerland", "escocia": "Scotland", "gales": "Wales", "noruega": "Norway", "suecia": "Sweden",
  "dinamarca": "Denmark", "turquia": "Turkey", "argelia": "Algeria", "egipto": "Egypt", "sudafrica": "South Africa",
  "nueva zelanda": "New Zealand", "arabia saudita": "Saudi Arabia", "catar": "Qatar", "iran": "Iran",
  "panama": "Panama", "haiti": "Haiti", "canada": "Canada", "mexico": "Mexico", "peru": "Peru",
  "albiceleste": "Argentina", "canarinha": "Brazil", "la vinotinto": "Venezuela", "vinotinto": "Venezuela",
};

/** Teams whose ESPN colour is white/unusable: their recognised brand colour. */
const BRAND: Record<string, string> = {
  "Real Madrid": "#00529f", "Juventus": "#1f1f1f", "Once Caldas": "#1f1f1f", "Fulham": "#1f1f1f",
  "Tottenham Hotspur": "#132257", "Newcastle United": "#241f20", "Valencia": "#ee3524",
};

const WORD = (key: string) => new RegExp(`(?:^|[^\\p{L}\\p{N}])${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=$|[^\\p{L}\\p{N}])`, "u");

function norm(text: string): string {
  return fold(text).replace(/[’'`.]/g, "").replace(/\s+/g, " ").trim();
}

/** Keys that are words in normal Spanish prose and must not be read as a team on their own. */
const PROSE = new Set(["america", "city", "united", "inter", "junior", "nacional", "milan", "medellin", "pereira", "tolima", "bucaramanga", "santa fe", "peru", "mexico", "panama", "canada", "iran"]);

export class TeamDirectory {
  private byKey = new Map<string, Team>();
  /** Longest keys first, so "Atlético Nacional" wins over "Nacional". */
  private keys: string[] = [];

  constructor(readonly teams: Team[]) {
    const byName = new Map<string, Team>();
    for (const t of teams) if (!byName.has(t.name)) byName.set(t.name, t);
    const add = (key: string, team: Team) => {
      const k = norm(key);
      if (k.length >= 3 && !this.byKey.has(k)) this.byKey.set(k, team);
    };
    // Aliases first (they encode the editorial choice), then full names, then short names.
    for (const [alias, name] of Object.entries(ALIASES)) { const t = byName.get(name); if (t) add(alias, t); }
    for (const t of teams) add(t.name, t);
    for (const t of teams) { add(t.short, t); add(t.location, t); }
    this.keys = [...this.byKey.keys()].sort((a, b) => b.length - a.length);
  }

  get size(): number { return this.teams.length; }

  /** The team behind a side name ("Millonarios", "Atl. Nacional", "Barça"). */
  match(name: string): Team | null {
    const n = norm(name);
    if (!n) return null;
    const exact = this.byKey.get(n);
    if (exact) return exact;
    // "Millonarios FC", "el Junior de Barranquilla": the longest key inside the name.
    for (const k of this.keys) if (k.length >= 4 && WORD(k).test(n)) return this.byKey.get(k) ?? null;
    return null;
  }

  /** Teams named in running text, in order of appearance (no repeats). */
  find(text: string, max = 2): Team[] {
    let t = norm(text);
    const hits: { at: number; team: Team }[] = [];
    for (const k of this.keys) {
      if (k.length < 4 && k !== "psg" && k !== "dim") continue;
      const m = WORD(k).exec(t);
      if (!m) continue;
      // Common words ("América", "City") only count with a capital letter in the original.
      if (PROSE.has(k) && !hasCapitalised(text, k)) continue;
      const team = this.byKey.get(k)!;
      const at = m.index + (m[0].length - k.length);
      if (!hits.some((h) => h.team.id === team.id)) hits.push({ at, team });
      t = t.slice(0, at) + " ".repeat(k.length) + t.slice(at + k.length);
    }
    return hits.sort((a, b) => a.at - b.at).map((h) => h.team).slice(0, max);
  }
}

function hasCapitalised(text: string, key: string): boolean {
  const m = WORD(key).exec(fold(text));
  if (!m) return false;
  const at = m.index + m[0].length - key.length;
  return /\p{Lu}/u.test(text.charAt(at));
}

// ── Colour ────────────────────────────────────────────────────────────────

function rgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}
function toHex([r, g, b]: number[]): string {
  return `#${[r, g, b].map((c) => Math.round(Math.max(0, Math.min(255, c))).toString(16).padStart(2, "0")).join("")}`;
}
function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** Contrast ratio against white. */
function onWhite(hex: string): number {
  return 1.05 / (luminance(hex) + 0.05);
}
function mix(hex: string, other: string, t: number): string {
  const a = rgb(hex); const b = rgb(other);
  return toHex(a.map((c, i) => c + (b[i] - c) * t));
}
function hue(hex: string): { h: number; s: number } {
  const [r, g, b] = rgb(hex).map((c) => c / 255);
  const max = Math.max(r, g, b); const min = Math.min(r, g, b); const d = max - min;
  if (!d) return { h: 0, s: 0 };
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: d / (1 - Math.abs(max + min - 1) || 1) };
}

/** A usable accent colour: brand override, else ESPN colour, else its alternate (never white). */
export function teamColor(team: Team): string | null {
  if (BRAND[team.name]) return BRAND[team.name];
  for (const c of [team.color, team.alt]) if (c && luminance(c) < 0.75 && onWhite(c) > 1.25) return c;
  return null;
}

export function toneOf(fill: string): TeamTone {
  let ink = fill;
  for (let i = 0; i < 12 && onWhite(ink) < 4.6; i += 1) ink = mix(ink, "#000000", 0.12);
  return { fill, ink, soft: mix(fill, "#ffffff", 0.92) };
}

export function teamTone(team: Team): TeamTone | null {
  const c = teamColor(team);
  return c ? toneOf(c) : null;
}

/** Two colours too alike to tell sides apart (both reds, both navy…). */
export function tooClose(a: string, b: string): boolean {
  const x = hue(a); const y = hue(b);
  if (x.s < 0.2 && y.s < 0.2) return Math.abs(luminance(a) - luminance(b)) < 0.15;
  const dh = Math.min(Math.abs(x.h - y.h), 360 - Math.abs(x.h - y.h));
  return dh < 28;
}

/** Side B's tone, moved away from side A when the two teams share colours. */
export function sideTones(a: Team | null, b: Team | null): [TeamTone | null, TeamTone | null] {
  const ta = a ? teamTone(a) : null;
  let tb = b ? teamTone(b) : null;
  if (ta && tb && tooClose(ta.fill, tb.fill)) {
    const alt = b?.alt && luminance(b.alt) < 0.75 && !tooClose(ta.fill, b.alt) ? b.alt : null;
    tb = alt ? toneOf(alt) : toneOf(luminance(ta.fill) > 0.12 ? "#1f2937" : "#94a3b8");
  }
  return [ta, tb];
}

export function toneVars(prefix: "--nx-art" | "--nx", a: TeamTone | null, b: TeamTone | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (a) Object.assign(out, { [`${prefix}-a`]: a.fill, [`${prefix}-a-ink`]: a.ink, [`${prefix}-a-soft`]: a.soft });
  if (b) Object.assign(out, { [`${prefix}-b`]: b.fill, [`${prefix}-b-ink`]: b.ink });
  return out;
}

// ── Visuals ───────────────────────────────────────────────────────────────

/** The two side names a visual shows, or the one team it is about. */
export function visualSides(v: Visual): [string, string] | [string] | null {
  if (v.kind === "marcador") { const s = scoreboard(v); return [s.home[0], s.away[0]]; }
  // A duel of two players wears their clubs' colours (crests on the posters).
  if (v.kind === "comparativa") {
    const club = v.rows.find(([k]) => /^(club|equipo)$/i.test(k.trim()));
    if (club && club[1]?.trim() && club[2]?.trim()) return [club[1].trim(), club[2].trim()];
  }
  // A player's card wears his club's colours.
  if (v.kind === "ficha") { const club = v.rows.find(([k]) => /^(club|equipo)/i.test(k.trim()))?.[1]?.trim(); return club ? [club] : null; }
  if (/\s+(?:vs\.?|versus|contra|frente a|-)\s+/i.test(v.title)) return sides(v.title);
  if (v.kind === "probabilidad") {
    const names = v.rows.map((r) => r[0]).filter((n) => !/^(empate|x|draw)$/i.test(fold(n).trim()));
    return names.length >= 2 ? [names[0], names[1]] : null;
  }
  return v.title ? [v.title] : null;
}

/** Visuals whose rows name teams (standings, rankings, form, head-to-head, fixtures). */
const ROW_CREST_KINDS = new Set(["tabla", "barras", "racha", "historial", "calendario", "porcentaje", "ficha"]);

/**
 * Official crest before every team name in a visual's rows: the leaf cells
 * whose whole text is a team ("Millonarios", "Atl. Nacional"). Idempotent.
 */
function crestRows(fig: HTMLElement, dir: TeamDirectory, selector = "td, th, dd, span, b, strong, em, li") {
  fig.querySelectorAll("img.nx-row-crest").forEach((img) => img.remove());
  const cells = fig.querySelectorAll<HTMLElement>(selector);
  cells.forEach((el) => {
    if (el.children.length || el.closest(".nx-sr, .sr-only, caption, figcaption")) return;
    const text = (el.textContent ?? "").trim();
    if (text.length < 3 || /\d/.test(text) || text.split(/\s+/).length > 5) return;
    const team = dir.match(text);
    if (!team?.logo) return;
    const img = document.createElement("img");
    img.className = "nx-row-crest";
    img.src = team.logo;
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    el.prepend(img);
  });
}

const cssUrl = (url: string) => `url("${url.replace(/["\\\n]/g, "")}")`;

/**
 * Crests + team colours on every visual under `root` that names teams.
 * Idempotent (re-run after edits); returns how many visuals were dressed.
 */
export function dressVisuals(root: ParentNode, dir: TeamDirectory): number {
  let dressed = 0;
  root.querySelectorAll<HTMLElement>("figure.nx-visual[data-nx-visual]").forEach((fig) => {
    let v: Visual | null = null;
    try { v = visualFromSource(decodeURIComponent(fig.dataset.nxVisual ?? "")); } catch { v = null; }
    if (v && ROW_CREST_KINDS.has(v.kind)) crestRows(fig, dir);
    else if (v?.kind === "comparativa") crestRows(fig, dir, ".nx-fc-club"); // player duel: crest by each club name
    const names = v ? visualSides(v) : null;
    const a = names ? dir.match(names[0]) : null;
    const b = names && names.length > 1 ? dir.match(names[1]!) : null;
    const key = `${a?.id ?? ""}|${b?.id ?? ""}`;
    if (fig.dataset.nxTeams === key) { if (a || b) dressed += 1; return; }
    // Clean a previous dressing (the visual was edited).
    for (const p of ["--nx-a", "--nx-a-ink", "--nx-a-soft", "--nx-b", "--nx-b-ink", "--nx-crest-a", "--nx-crest-b"]) fig.style.removeProperty(p);
    delete fig.dataset.nxCrests;
    fig.dataset.nxTeams = key;
    if (!a && !b) return;
    const [ta, tb] = sideTones(a, b);
    for (const [k, val] of Object.entries(toneVars("--nx", ta, tb))) fig.style.setProperty(k, val);
    if (a) fig.style.setProperty("--nx-crest-a", cssUrl(a.logo));
    if (b) fig.style.setProperty("--nx-crest-b", cssUrl(b.logo));
    fig.dataset.nxCrests = a && b ? "ab" : a ? "a" : "b";
    dressed += 1;
  });
  return dressed;
}

// ── Loading ───────────────────────────────────────────────────────────────

const STORE_KEY = "nexus-teams-v1";
const TTL = 12 * 3600 * 1000;
let pending: Promise<TeamDirectory | null> | null = null;

/** The team directory, cached for 12 h in the browser (one fetch per day per reader). */
export function loadTeams(url: string): Promise<TeamDirectory | null> {
  if (pending) return pending;
  pending = (async () => {
    try {
      const raw = typeof window !== "undefined" ? window.localStorage.getItem(STORE_KEY) : null;
      if (raw) {
        const { at, teams } = JSON.parse(raw) as { at: number; teams: Team[] };
        if (Date.now() - at < TTL && Array.isArray(teams) && teams.length) return new TeamDirectory(teams);
      }
    } catch { /* blocked storage: fetch */ }
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const teams = (await res.json()) as Team[];
      if (!Array.isArray(teams) || !teams.length) return null;
      try { window.localStorage.setItem(STORE_KEY, JSON.stringify({ at: Date.now(), teams })); } catch { /* full storage */ }
      return new TeamDirectory(teams);
    } catch {
      return null;
    }
  })();
  pending.then((d) => { if (!d) pending = null; }); // retry next time after a failure
  return pending;
}
