// NEXUS Visual Engine — core.
//
// A visual is structured sports data with an editorial purpose. It travels
// as a fenced text block (what ChatGPT writes and the editor edits):
//
//   :::barras Goles en la temporada
//   Haaland | 27
//   Kane | 24
//   Fuente: Opta
//   :::
//
// and is published as static, sanitizer-safe HTML (no JS needed to read it,
// indexable, identical in the editor and the portal). The fence text rides
// along in data-nx-visual, so the editor, the reel renderer and the reader's
// interactive layer all start from the same data.
//
// Each kind is a VisualSpec registered here (see ./kinds). Adding a kind =
// one spec file + its CSS; the renderer, the parser, the editor studio, the
// AI prompt and the validator pick it up from the registry.

export type VisualKind =
  | "cifras" | "barras" | "comparativa" | "cronologia" | "clave"
  | "marcador" | "racha" | "porcentaje" | "tabla" | "destacado"
  | "evolucion" | "flujo" | "campo" | "distribucion"
  | "alineacion" | "radar" | "ficha" | "historial" | "progreso" | "calendario" | "trivia"
  | "xg" | "percentiles" | "probabilidad" | "dispersion"
  | "itinerario" | "estadio";

/** Editorial families: how the studio groups kinds and how the reader experiences them. */
export type Family = "sintesis" | "rendimiento" | "partido" | "tactica" | "historia" | "contexto" | "lector";

export const FAMILY_LABEL: Record<Family, string> = {
  sintesis: "Síntesis", rendimiento: "Rendimiento", partido: "Partido", tactica: "Táctica", historia: "Historia", contexto: "Contexto", lector: "Para el lector",
};

/**
 * Where the numbers come from. Every visual keeps it:
 * - oficial: confirmed by the competent body (club, liga, federación).
 * - fuente: attributed to a named source (Opta, a newspaper…).
 * - calculo: computed by NEXUS from attributed data (the line says from what).
 * null: no provenance written — the validator flags it before publishing.
 */
export type Basis = "oficial" | "fuente" | "calculo";

export const BASIS_LABEL: Record<Basis, string> = { oficial: "Dato oficial", fuente: "Fuente", calculo: "Cálculo NEXUS" };
const BASIS_PREFIX: Record<Basis, string> = { oficial: "Oficial", fuente: "Fuente", calculo: "Cálculo" };

export interface Visual {
  kind: VisualKind;
  title: string;
  rows: string[][];
  source: string | null;
  basis: Basis | null;
}

export interface VisualSpec {
  kind: VisualKind;
  /** Kicker shown on the visual ("Cara a cara"). */
  label: string;
  family: Family;
  /** One line: what this visual explains. Shown in the studio and the AI prompt. */
  purpose: string;
  /** Extra words accepted after ::: (accents and case ignored). */
  aliases: string[];
  /** Column names, for the studio grid and the prompt. */
  columns: string[];
  /** A row needs at least this many non-empty cells. */
  minCells: number;
  maxRows?: number;
  /** Rows need at least this many usable entries (after normalize). */
  minRows?: number;
  /** Example rows: placeholders for the studio/prompt, never published as data. */
  example: string[][];
  /** Example title (with placeholders). */
  exampleTitle: string;
  /** Data rule for the AI prompt / studio help. */
  rule?: string;
  /** Kind-specific cleanup; return null when the rows can't tell anything. */
  normalize?: (rows: string[][], title: string) => string[][] | null;
  /** Body HTML (inside the figure, after the header). */
  render: (v: Visual) => string;
  /** Plain-language reading of the data (screen readers, SEO, reel subtitles). */
  describe: (v: Visual) => string;
  /** The body is graphic-only (SVG/positions): also publish a hidden data table. */
  graphic?: boolean;
  /** What the reader can do with it (studio help). */
  interaction?: string;
  /** Editorial warnings specific to this kind (validator). */
  checks?: (v: Visual) => string[];
  /** The title names two sides ("A vs B"). */
  needsSides?: boolean;
  /** The body already shows the title (a player card): don't repeat it in the header. */
  titleInBody?: boolean;
  /**
   * "Lectura NEXUS": one computed sentence that says what the numbers mean
   * (gap to the leader, points won, trend). Derived only from the visual's
   * own rows — never new data — and labelled as a NEXUS calculation.
   */
  insight?: (v: Visual) => string | null;
}

const REGISTRY = new Map<VisualKind, VisualSpec>();
const ALIASES = new Map<string, VisualKind>();

export function registerVisual(spec: VisualSpec): void {
  REGISTRY.set(spec.kind, spec);
  for (const word of [spec.kind, ...spec.aliases]) ALIASES.set(fold(word), spec.kind);
}

export function getSpec(kind: VisualKind): VisualSpec {
  const spec = REGISTRY.get(kind);
  if (!spec) throw new Error(`Visual sin registrar: ${kind}`);
  return spec;
}

export function listSpecs(): VisualSpec[] {
  return [...REGISTRY.values()];
}

export const VISUAL_OPEN = /^:::\s*([a-záéíóúñ]+)\s*(.*)$/i;
export const VISUAL_CLOSE = /^:::\s*$/;

export function fold(text: string): string {
  return text.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function visualKind(word: string): VisualKind | null {
  return ALIASES.get(fold(word)) ?? null;
}

const BASIS_LINE = /^(fuente|fuentes|source|oficial|confirmado|cálculo|calculo|calculado)\s*:\s*(.+)$/i;

function basisOf(word: string): Basis {
  const w = fold(word);
  if (w === "oficial" || w === "confirmado") return "oficial";
  if (w.startsWith("calcul")) return "calculo";
  return "fuente";
}

/** Fence text (without the ::: lines) -> visual; null when it isn't usable. */
export function parseVisual(kindWord: string, title: string, lines: string[]): Visual | null {
  const kind = visualKind(kindWord);
  if (!kind) return null;
  const spec = getSpec(kind);
  let source: string | null = null;
  let basis: Basis | null = null;
  const rows: string[][] = [];
  for (const raw of lines) {
    const line = raw.replace(/\*\*|__/g, "").replace(/^\s*[-*•]\s+/, "").trim();
    if (!line || VISUAL_CLOSE.test(line)) continue;
    const src = line.match(BASIS_LINE);
    if (src) { source = src[2].trim(); basis = basisOf(src[1]); continue; }
    rows.push(spec.minCells === 1 ? [line] : line.split("|").map((cell) => cell.trim()));
  }
  const cleanTitle = title.replace(/\*\*|__/g, "").trim();
  let usable: string[][] | null = rows.filter((r) => r.length >= spec.minCells && r.slice(0, spec.minCells).every(Boolean));
  if (spec.normalize) usable = spec.normalize(usable, cleanTitle);
  if (!usable || usable.length < (spec.minRows ?? 1)) return null;
  return { kind, title: cleanTitle, rows: usable.slice(0, spec.maxRows ?? 12), source, basis };
}

/** Visual -> fence text (round-trips through parseVisual). */
export function visualSource(v: Visual): string {
  const body = v.rows.map((r) => r.join(" | "));
  const prov = v.source ? [`${BASIS_PREFIX[v.basis ?? "fuente"]}: ${v.source}`] : [];
  return [`:::${v.kind}${v.title ? ` ${v.title}` : ""}`, ...body, ...prov, ":::"].join("\n");
}

/** Fence source (as stored in data-nx-visual) -> visual. */
export function visualFromSource(source: string): Visual | null {
  const [head, ...rest] = source.replace(/\r/g, "").split("\n");
  const open = head?.trim().match(VISUAL_OPEN);
  return open ? parseVisual(open[1], open[2] ?? "", rest) : null;
}

/** The fence text stored in a visual's HTML, or null when the HTML isn't a visual. */
export function visualSourceFromHtml(html: string): string | null {
  const m = html.match(/data-nx-visual="([^"]*)"/);
  if (!m) return null;
  try { return decodeURIComponent(m[1]); } catch { return null; }
}

// ── Shared helpers for specs ───────────────────────────────────────────────

/** "27", "1,08", "45 %", "€120 M", "3-1" -> 27, 1.08, 45, 120, 3. */
export function numberOf(value: string): number | null {
  const m = value.replace(/\s/g, "").match(/-?\d+(?:[.,]\d+)*/);
  if (!m) return null;
  let digits = m[0];
  if (/^-?\d{1,3}([.,]\d{3})+$/.test(digits)) digits = digits.replace(/[.,]/g, ""); // 1.200 / 1,200
  else digits = digits.replace(",", ".");
  const n = Number(digits);
  return Number.isFinite(n) ? n : null;
}

export function esc(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function pct(value: number, max: number): number {
  if (max <= 0) return 0;
  return Math.max(4, Math.min(100, Math.round((value / max) * 100)));
}

export function delay(i: number): string {
  return `animation-delay:${Math.min(i, 10) * 90}ms`;
}

/** Spanish number formatting for computed values (1 decimal max). */
export function fmt(n: number, decimals = 1): string {
  const r = Math.round(n * 10 ** decimals) / 10 ** decimals;
  return r.toLocaleString("es-CO", { maximumFractionDigits: decimals });
}

/** "A vs B" / "A - B" / "A contra B" -> [A, B]. */
export function sides(title: string): [string, string] {
  const [a, b] = title.split(/\s+(?:vs\.?|versus|contra|frente a|-)\s+/i);
  return [a?.trim() || "A", b?.trim() || "B"];
}

export function hasSides(title: string): boolean {
  return /\s+(?:vs\.?|versus|contra|frente a|-)\s+/i.test(title);
}

/** Hidden data table: the text alternative of graphic-only visuals. */
export function srTable(caption: string, header: string[], rows: string[][]): string {
  return `<table class="nx-sr"><caption>${esc(caption)}</caption><thead><tr>${header.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
}

// ── Rendering ──────────────────────────────────────────────────────────────

export function visualLabel(kind: VisualKind): string {
  return getSpec(kind).label;
}

function provenance(v: Visual): string {
  if (!v.source) return "";
  const basis = v.basis ?? "fuente";
  return `<figcaption><span class="nx-prov nx-prov-${basis}">${BASIS_LABEL[basis]}</span>${esc(v.source)}</figcaption>`;
}

/** Visual -> the HTML stored in the article (sanitizer-safe: classes, inline style, data-*, aria-*, SVG). */
export function renderVisual(v: Visual): string {
  const spec = getSpec(v.kind);
  const hasTitle = Boolean(v.title) && fold(v.title) !== fold(spec.label);
  const showTitle = hasTitle && !spec.titleInBody;
  const head = `<div class="nx-v-head"><span class="nx-v-kicker">${spec.label}</span>${showTitle ? `<span class="nx-v-title">${esc(v.title)}</span>` : ""}</div>`;
  const body = spec.render(v);
  const alt = spec.graphic ? `<p class="nx-sr">${esc(spec.describe(v))}</p>` : "";
  const label = esc(`${spec.label}${hasTitle ? `: ${v.title}` : ""}`);
  return `<figure class="nx-visual nx-${v.kind}" data-nx-visual="${encodeURIComponent(visualSource(v))}" aria-label="${label}">${head}${body}${alt}${insightHtml(v)}${provenance(v)}</figure>`;
}

function insightHtml(v: Visual): string {
  const text = insightOf(v);
  return text ? `<p class="nx-insight"><span class="nx-insight-k">Lectura NEXUS</span><span class="nx-insight-t">${esc(text)}</span></p>` : "";
}

export function insightOf(v: Visual): string | null {
  try { return getSpec(v.kind).insight?.(v) ?? null; } catch { return null; }
}

export function describeVisual(v: Visual): string {
  return getSpec(v.kind).describe(v);
}
