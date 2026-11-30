// Native visuals for articles: charts drawn with plain HTML + CSS (no images,
// no JS), so they load instantly, are indexable text for Google and look the
// same in the editor and on the portal (styles + entrance animations:
// `.nx-visual` in globals.css). The same data also renders as 9:16 reel
// slides (app/og/capsule/chart.tsx), so every chart is a TikTok frame too.
//
// ChatGPT writes them as fenced text blocks inside its answer:
//
//   :::barras Goles en la temporada
//   Haaland | 27
//   Kane | 24
//   Fuente: Opta
//   :::
//
// The source text travels in data-nx-visual, so "Copiar para IA" gives
// ChatGPT back the same fence and a round-trip never loses a chart.

export type VisualKind =
  | "cifras" | "barras" | "comparativa" | "cronologia" | "clave"
  | "marcador" | "racha" | "porcentaje" | "tabla" | "destacado";

export interface Visual {
  kind: VisualKind;
  title: string;
  rows: string[][];
  source: string | null;
}

const KIND_ALIASES: Record<string, VisualKind> = {
  cifras: "cifras", datos: "cifras", numeros: "cifras", stats: "cifras",
  barras: "barras", grafico: "barras", ranking: "barras",
  comparativa: "comparativa", comparacion: "comparativa", versus: "comparativa", vs: "comparativa", duelo: "comparativa",
  cronologia: "cronologia", linea: "cronologia", timeline: "cronologia",
  clave: "clave", claves: "clave", resumen: "clave",
  marcador: "marcador", resultado: "marcador", score: "marcador",
  racha: "racha", forma: "racha", ultimos: "racha",
  porcentaje: "porcentaje", porcentajes: "porcentaje", dona: "porcentaje", donas: "porcentaje", posesion: "porcentaje",
  tabla: "tabla", posiciones: "tabla", clasificacion: "tabla",
  destacado: "destacado", dato: "destacado", hero: "destacado",
};

export const VISUAL_OPEN = /^:::\s*([a-záéíóúñ]+)\s*(.*)$/i;
export const VISUAL_CLOSE = /^:::\s*$/;

export function fold(text: string): string {
  return text.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function visualKind(word: string): VisualKind | null {
  return KIND_ALIASES[fold(word)] ?? null;
}

const MIN_CELLS: Record<VisualKind, number> = {
  cifras: 2, barras: 2, comparativa: 3, cronologia: 2, clave: 1, marcador: 2, racha: 2, porcentaje: 2, tabla: 2, destacado: 2,
};

/** Fence text (without the ::: lines) -> visual; null when it isn't usable. */
export function parseVisual(kindWord: string, title: string, lines: string[]): Visual | null {
  const kind = visualKind(kindWord);
  if (!kind) return null;
  let source: string | null = null;
  const rows: string[][] = [];
  for (const raw of lines) {
    const line = raw.replace(/\*\*|__/g, "").replace(/^\s*[-*•]\s+/, "").trim();
    if (!line || VISUAL_CLOSE.test(line)) continue;
    const src = line.match(/^(fuente|fuentes|source)\s*:\s*(.+)$/i);
    if (src) { source = src[2].trim(); continue; }
    rows.push(kind === "clave" ? [line] : line.split("|").map((cell) => cell.trim()));
  }
  let usable = rows.filter((r) => r.length >= MIN_CELLS[kind] && r.every(Boolean));
  if (kind === "marcador" && usable.filter((r) => numberOf(r[1]) !== null).length < 2) return null;
  if (kind === "porcentaje") usable = usable.filter((r) => numberOf(r[1]) !== null);
  if (kind === "destacado") usable = usable.slice(0, 1);
  if (!usable.length) return null;
  return { kind, title: title.replace(/\*\*|__/g, "").trim(), rows: usable.slice(0, 12), source };
}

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

function esc(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function pct(value: number, max: number): number {
  if (max <= 0) return 0;
  return Math.max(4, Math.min(100, Math.round((value / max) * 100)));
}

export function visualSource(v: Visual): string {
  const body = v.rows.map((r) => r.join(" | "));
  return [`:::${v.kind}${v.title ? ` ${v.title}` : ""}`, ...body, ...(v.source ? [`Fuente: ${v.source}`] : []), ":::"].join("\n");
}

/** Fence source (as stored in data-nx-visual) -> visual. */
export function visualFromSource(source: string): Visual | null {
  const [head, ...rest] = source.replace(/\r/g, "").split("\n");
  const open = head?.trim().match(VISUAL_OPEN);
  return open ? parseVisual(open[1], open[2] ?? "", rest) : null;
}

export const VISUAL_LABEL: Record<VisualKind, string> = {
  cifras: "En cifras", barras: "Ranking", comparativa: "Cara a cara", cronologia: "Cronología", clave: "Lo que debes saber",
  marcador: "Resultado", racha: "Racha", porcentaje: "En porcentaje", tabla: "Tabla", destacado: "El dato",
};

// Rows where the SMALLER number is the better one (goals against, defeats…).
const LOWER_IS_BETTER = /(en contra|recibid|encajad|derrota|perdid|tarjeta|expuls|falta|lesion|error|posicion|puesto|ranking)/;

export function sides(title: string): [string, string] {
  const [a, b] = title.split(/\s+(?:vs\.?|versus|contra|frente a|-)\s+/i);
  return [a?.trim() || "A", b?.trim() || "B"];
}

export interface CompareRow { label: string; a: string; b: string; share: number; winner: "a" | "b" | null }
export function compareRows(v: Visual): CompareRow[] {
  return v.rows.map(([label, a, b]) => {
    const na = numberOf(a) ?? 0;
    const nb = numberOf(b) ?? 0;
    const total = Math.abs(na) + Math.abs(nb);
    const share = total ? Math.round((Math.abs(na) / total) * 100) : 50;
    const aBetter = LOWER_IS_BETTER.test(fold(label)) ? na < nb : na > nb;
    return { label, a, b, share, winner: na === nb ? null : aBetter ? "a" : "b" };
  });
}

export type FormResult = "G" | "E" | "P";
/** "G G E P G" / "V-E-D" / "WWDLW" -> results (most recent last, as written). */
export function formTokens(value: string): FormResult[] {
  const letters = value.toUpperCase().replace(/[^GVWEDPL]/g, "").split("");
  // "D" is a draw in English (W/D/L) but a defeat in Spanish (V/E/D, G/E/D).
  const english = letters.some((c) => c === "W" || c === "L");
  const map: Record<string, FormResult> = { G: "G", V: "G", W: "G", E: "E", P: "P", L: "P", D: english ? "E" : "P" };
  return letters.map((c) => map[c]).slice(0, 10);
}

export interface Scoreboard { home: [string, string]; away: [string, string]; events: [string, string][]; winner: "home" | "away" | null }
export function scoreboard(v: Visual): Scoreboard {
  const teams = v.rows.filter((r) => numberOf(r[1]) !== null && !/^\d+['’]?$/.test(r[0])).slice(0, 2);
  const events = v.rows.filter((r) => !teams.includes(r)).map((r) => [r[0], r.slice(1).join(" · ")] as [string, string]).slice(0, 6);
  const h = numberOf(teams[0][1]) ?? 0;
  const a = numberOf(teams[1][1]) ?? 0;
  return { home: [teams[0][0], teams[0][1]], away: [teams[1][0], teams[1][1]], events, winner: h === a ? null : h > a ? "home" : "away" };
}

/** Standings: optional header row (no digits), then rows. */
export function tableParts(v: Visual): { header: string[] | null; rows: string[][] } {
  const [first, ...rest] = v.rows;
  const isHeader = rest.length > 0 && !first.some((cell) => /\d/.test(cell));
  return { header: isHeader ? first : null, rows: isHeader ? rest : v.rows };
}

function delay(i: number): string {
  return `animation-delay:${Math.min(i, 10) * 90}ms`;
}

/** Visual -> the HTML stored in the article (sanitizer-safe: classes, inline style, data-*). */
export function renderVisual(v: Visual): string {
  const showTitle = v.title && fold(v.title) !== fold(VISUAL_LABEL[v.kind]);
  const head = `<div class="nx-v-head"><span class="nx-v-kicker">${VISUAL_LABEL[v.kind]}</span>${showTitle ? `<span class="nx-v-title">${esc(v.title)}</span>` : ""}</div>`;
  let body = "";

  if (v.kind === "cifras") {
    body = `<div class="nx-stats">${v.rows.slice(0, 6).map(([value, label], i) =>
      `<div class="nx-stat" style="${delay(i)}"><span class="nx-stat-value">${esc(value)}</span><span class="nx-stat-label">${esc(label)}</span></div>`).join("")}</div>`;
  }

  if (v.kind === "destacado") {
    const [value, label] = v.rows[0];
    body = `<div class="nx-hero"><span class="nx-hero-value">${esc(value)}</span><span class="nx-hero-label">${esc(label)}</span></div>`;
  }

  if (v.kind === "barras") {
    const values = v.rows.map((r) => numberOf(r[1]) ?? 0);
    const max = Math.max(...values);
    body = `<div class="nx-bars">${v.rows.map(([label, value], i) =>
      `<div class="nx-bar${values[i] === max ? " nx-top" : ""}"><span class="nx-bar-rank">${i + 1}</span><span class="nx-bar-label">${esc(label)}</span><span class="nx-bar-track"><span class="nx-bar-fill" style="width:${pct(values[i], max)}%;${delay(i)}"></span></span><span class="nx-bar-value">${esc(value)}</span></div>`).join("")}</div>`;
  }

  if (v.kind === "comparativa") {
    const [a, b] = sides(v.title);
    const names = `<div class="nx-cmp-names"><span class="nx-cmp-name-a">${esc(a)}</span><span class="nx-cmp-vs">VS</span><span class="nx-cmp-name-b">${esc(b)}</span></div>`;
    body = names + `<div class="nx-cmp">${compareRows(v).map((r, i) => {
      const win = r.winner ? ` nx-win-${r.winner}` : "";
      return `<div class="nx-cmp-row${win}"><div class="nx-cmp-values"><span class="nx-cmp-a">${esc(r.a)}</span><span class="nx-cmp-label">${esc(r.label)}</span><span class="nx-cmp-b">${esc(r.b)}</span></div><div class="nx-cmp-bar"><span class="nx-cmp-fill-a" style="width:${r.share}%;${delay(i)}"></span><span class="nx-cmp-fill-b" style="width:${100 - r.share}%;${delay(i)}"></span></div></div>`;
    }).join("")}</div>`;
  }

  if (v.kind === "marcador") {
    const s = scoreboard(v);
    const team = (side: "home" | "away", [name, goals]: [string, string]) =>
      `<div class="nx-sb-team${s.winner === side ? " nx-sb-win" : ""}"><span class="nx-sb-name">${esc(name)}</span><span class="nx-sb-goals">${esc(goals)}</span></div>`;
    const events = s.events.length
      ? `<ul class="nx-sb-events">${s.events.map(([minute, what], i) => `<li style="${delay(i)}"><span class="nx-sb-min">${esc(minute)}</span><span>${esc(what)}</span></li>`).join("")}</ul>`
      : "";
    body = `<div class="nx-sb">${team("home", s.home)}<span class="nx-sb-sep">–</span>${team("away", s.away)}</div>${events}`;
  }

  if (v.kind === "racha") {
    body = `<div class="nx-form">${v.rows.map(([team, results]) =>
      `<div class="nx-form-row"><span class="nx-form-team">${esc(team)}</span><span class="nx-form-chips">${formTokens(results).map((r, i) =>
        `<span class="nx-chip nx-chip-${r}" style="${delay(i)}">${r}</span>`).join("")}</span></div>`).join("")}</div>`;
  }

  if (v.kind === "porcentaje") {
    body = `<div class="nx-donuts">${v.rows.slice(0, 4).map(([label, value], i) => {
      const n = Math.max(0, Math.min(100, numberOf(value) ?? 0));
      return `<div class="nx-donut" style="--v:${n};${delay(i)}"><span class="nx-donut-ring"><span class="nx-donut-value">${esc(value.includes("%") ? value : `${value}%`)}</span></span><span class="nx-donut-label">${esc(label)}</span></div>`;
    }).join("")}</div>`;
  }

  if (v.kind === "tabla") {
    const { header, rows } = tableParts(v);
    const cols = Math.max(...rows.map((r) => r.length), header?.length ?? 0);
    // Two columns (team | points): add the position so every table reads the same.
    const ranked = cols === 2;
    const n = ranked ? 3 : cols;
    const grid = `grid-template-columns:2.2rem minmax(0,1fr) repeat(${n - 2},minmax(2.6rem,auto))`;
    const cells = (r: string[], i: number | null) => (ranked ? [i === null ? "#" : String(i + 1), ...r] : r);
    const head = header ? `<div class="nx-tb-row nx-tb-head" style="${grid}">${cells(header, null).map((c) => `<span>${esc(c)}</span>`).join("")}</div>` : "";
    body = `<div class="nx-tb">${head}${rows.map((r, i) =>
      `<div class="nx-tb-row${i === 0 ? " nx-tb-first" : ""}" style="${grid};${delay(i)}">${cells(r, i).map((c) => `<span>${esc(c)}</span>`).join("")}</div>`).join("")}</div>`;
  }

  if (v.kind === "cronologia") {
    body = `<ol class="nx-timeline">${v.rows.map(([when, what], i) =>
      `<li style="${delay(i)}"><span class="nx-tl-when">${esc(when)}</span><span class="nx-tl-what">${esc(what)}</span></li>`).join("")}</ol>`;
  }

  if (v.kind === "clave") {
    body = `<ul class="nx-keys">${v.rows.map(([point], i) => `<li style="${delay(i)}">${esc(point)}</li>`).join("")}</ul>`;
  }

  const caption = v.source ? `<figcaption>Fuente: ${esc(v.source)}</figcaption>` : "";
  return `<figure class="nx-visual nx-${v.kind}" data-nx-visual="${encodeURIComponent(visualSource(v))}">${head}${body}${caption}</figure>`;
}

/** The fence text stored in a visual's HTML, or null when the HTML isn't a visual. */
export function visualSourceFromHtml(html: string): string | null {
  const m = html.match(/data-nx-visual="([^"]*)"/);
  if (!m) return null;
  try { return decodeURIComponent(m[1]); } catch { return null; }
}
