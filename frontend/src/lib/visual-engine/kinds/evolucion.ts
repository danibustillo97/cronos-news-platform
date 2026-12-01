// Evolución: one to three series across seasons/matchdays — how a player or
// team got here. Lines are SVG (stretched to the box, strokes unscaled);
// labels, dots and the readout are HTML so text stays legible on a phone.
// The readout shows the latest point without JS; the reader layer
// (../interact.ts) moves it to whatever point is hovered or tapped and lets
// the legend switch series on and off.

import { esc, fmt, numberOf, registerVisual, srTable, type Visual } from "../core";

export interface Evolution {
  series: string[];
  points: { x: string; values: (number | null)[]; raw: string[] }[];
  min: number;
  max: number;
}

const MAX_SERIES = 3;

function isHeader(row: string[]): boolean {
  return row.slice(1).every((c) => numberOf(c) === null);
}

export function evolution(v: Visual): Evolution {
  const [first, ...rest] = v.rows;
  const header = isHeader(first) ? first : null;
  const data = header ? rest : v.rows;
  const width = Math.min(MAX_SERIES, Math.max(...data.map((r) => r.length - 1)));
  const series = Array.from({ length: width }, (_, i) => header?.[i + 1]?.trim() || (width === 1 ? v.title || "Valor" : `Serie ${i + 1}`));
  const points = data.map((r) => {
    const raw = r.slice(1, width + 1);
    return { x: r[0], raw, values: Array.from({ length: width }, (_, i) => (raw[i] ? numberOf(raw[i]) : null)) };
  });
  const all = points.flatMap((p) => p.values).filter((n): n is number => n !== null);
  const lo = Math.min(0, ...all);
  const hi = Math.max(...all);
  return { series, points, min: lo, max: hi === lo ? lo + 1 : hi };
}

const PAD_X = 5;
const PAD_Y = 8;
export function xAt(i: number, n: number): number {
  return n <= 1 ? 50 : PAD_X + (i * (100 - 2 * PAD_X)) / (n - 1);
}
export function yAt(value: number, e: Evolution): number {
  return PAD_Y + (1 - (value - e.min) / (e.max - e.min)) * (100 - 2 * PAD_Y);
}

/** Every point's reading is in the HTML (latest visible); the reader layer only toggles `hidden`. */
function readouts(e: Evolution): string {
  const last = e.points.length - 1;
  return e.points.map((p, i) => `<span class="nx-ev-read-p" data-nx-i="${i}"${i === last ? "" : " hidden"}><span class="nx-ev-read-x">${esc(p.x)}</span>${e.series.map((name, s) =>
    `<span class="nx-ev-read-v nx-s${s}"><i></i>${esc(name)} <b>${esc(p.raw[s] || "—")}</b></span>`).join("")}</span>`).join("");
}

/** Trend of the protagonist + the moment one series overtook the other. */
function evolucionInsight(v: Visual): string | null {
  const e = evolution(v);
  const known = e.points.map((p, i) => ({ p, i })).filter(({ p }) => p.values[0] !== null);
  if (known.length < 2) return null;
  const name = e.series[0];
  const last = known[known.length - 1];
  const prev = known[known.length - 2];
  const delta = last.p.values[0]! - prev.p.values[0]!;
  const best = Math.max(...known.map(({ p }) => p.values[0]!));
  const first = known[0];
  const growth = first.p.values[0]! > 0 ? ((last.p.values[0]! - first.p.values[0]!) / first.p.values[0]!) * 100 : null;
  let text = `${name}: ${last.p.raw[0]} en ${last.p.x}`;
  text += delta === 0 ? `, igual que en ${prev.p.x}` : `, ${delta > 0 ? "+" : "−"}${fmt(Math.abs(delta))} respecto a ${prev.p.x}`;
  if (last.p.values[0] === best && known.length >= 3) text += " y su mejor registro de la serie";
  else if (growth !== null && known.length >= 3 && Math.abs(growth) >= 10) text += `; ${growth > 0 ? "creció" : "cayó"} un ${fmt(Math.abs(growth), 0)} % desde ${first.p.x}`;
  text += ".";
  // Overtake: the last time series 0 and 1 swapped order.
  if (e.series.length > 1) {
    let lastSwap: { x: string; ahead: number } | null = null;
    let prevSign = 0;
    for (const p of e.points) {
      const [a, b] = [p.values[0], p.values[1]];
      if (a === null || b === null || a === b) continue;
      const sign = a > b ? 1 : -1;
      if (prevSign && sign !== prevSign) lastSwap = { x: p.x, ahead: sign > 0 ? 0 : 1 };
      prevSign = sign;
    }
    if (lastSwap) text += ` ${e.series[lastSwap.ahead]} pasó por delante de ${e.series[1 - lastSwap.ahead]} en ${lastSwap.x}.`;
  }
  return text;
}

registerVisual({
  kind: "evolucion", label: "Evolución", family: "rendimiento",
  purpose: "Cómo cambió una cifra por temporadas o jornadas (hasta 3 protagonistas).",
  aliases: ["temporadas", "tendencia", "progresion", "lineas"],
  columns: ["Temporada", "Serie A", "Serie B"], minCells: 2, minRows: 2,
  exampleTitle: "Goles por temporada",
  example: [["Temporada", "Jugador A", "Jugador B"], ["2022-23", "18", "12"], ["2023-24", "24", "17"], ["2024-25", "27", "21"]],
  rule: "Primera fila: «Temporada | Nombre | Nombre». De 3 a 12 puntos, en orden cronológico. Celda vacía si no hay dato (no la inventes).",
  interaction: "Pasa el dedo por el gráfico para leer cada punto; toca la leyenda para aislar una serie.",
  graphic: true,
  normalize: (rows) => {
    if (!rows.length) return null;
    const header = isHeader(rows[0]) ? [rows[0]] : [];
    const data = rows.slice(header.length).filter((r) => r.slice(1).some((c) => numberOf(c) !== null));
    return data.length >= 2 ? [...header, ...data] : null;
  },
  render: (v) => {
    const e = evolution(v);
    const n = e.points.length;
    const step = Math.ceil(n / 6);
    const legend = e.series.length > 1
      ? `<div class="nx-legend" role="group" aria-label="Series">${e.series.map((name, s) =>
        `<button type="button" class="nx-key nx-s${s}" data-nx-series="${s}" aria-pressed="true"><i></i>${esc(name)}</button>`).join("")}</div>`
      : "";
    const grid = [25, 50, 75].map((y) => `<line class="nx-ev-grid" x1="0" y1="${y}" x2="100" y2="${y}" vector-effect="non-scaling-stroke"></line>`).join("");
    const lines = e.series.map((_, s) => {
      const pts = e.points.map((p, i) => (p.values[s] === null ? null : `${xAt(i, n).toFixed(2)},${yAt(p.values[s]!, e).toFixed(2)}`)).filter(Boolean).join(" ");
      return `<polyline class="nx-ev-line nx-s${s}" points="${pts}" vector-effect="non-scaling-stroke"></polyline>`;
    }).join("");
    const dots = e.points.map((p, i) => e.series.map((_, s) => (p.values[s] === null ? "" :
      `<span class="nx-ev-dot nx-s${s}${i === n - 1 ? " nx-on" : ""}" data-nx-i="${i}" style="left:${xAt(i, n).toFixed(2)}%;top:${yAt(p.values[s]!, e).toFixed(2)}%"></span>`)).join("")).join("");
    const half = n > 1 ? (100 - 2 * PAD_X) / (n - 1) / 2 : 50;
    const cols = e.points.map((p, i) =>
      `<button type="button" class="nx-ev-col" data-nx-i="${i}" style="left:${Math.max(0, xAt(i, n) - half).toFixed(2)}%;width:${(half * 2).toFixed(2)}%" aria-label="${esc(`${p.x}: ${e.series.map((s, k) => `${s} ${p.raw[k] || "sin dato"}`).join(", ")}`)}"></button>`).join("");
    const xs = e.points.map((p, i) =>
      `<span class="${i % step === 0 || i === n - 1 ? "" : "nx-ev-x-minor"}" style="left:${xAt(i, n).toFixed(2)}%">${esc(p.x)}</span>`).join("");
    return `<div class="nx-ev" data-n="${n}">${legend}<div class="nx-ev-read" aria-live="polite">${readouts(e)}</div>`
      + `<div class="nx-ev-plot"><span class="nx-ev-max">${esc(fmt(e.max))}</span><span class="nx-ev-min">${esc(fmt(e.min))}</span>`
      + `<svg class="nx-ev-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${grid}${lines}</svg>${dots}${cols}</div>`
      + `<div class="nx-ev-x" aria-hidden="true">${xs}</div></div>`
      + srTable(v.title || "Evolución", ["", ...e.series], e.points.map((p) => [p.x, ...e.series.map((_, s) => p.raw[s] || "—")]));
  },
  describe: (v) => {
    const e = evolution(v);
    const parts = e.series.map((name, s) => {
      const known = e.points.filter((p) => p.values[s] !== null);
      if (!known.length) return "";
      const first = known[0];
      const last = known[known.length - 1];
      const best = known.reduce((a, b) => (b.values[s]! > a.values[s]! ? b : a));
      return `${name}: de ${first.raw[s]} (${first.x}) a ${last.raw[s]} (${last.x}), máximo ${best.raw[s]} en ${best.x}`;
    }).filter(Boolean);
    return `${v.title ? `${v.title}. ` : ""}${parts.join(". ")}.`;
  },
  insight: evolucionInsight,
  checks: (v) => {
    const e = evolution(v);
    const out: string[] = [];
    if (e.points.length < 3) out.push("Con menos de 3 puntos la tendencia dice poco: considera «cifras».");
    e.series.forEach((name, s) => { if (e.points.filter((p) => p.values[s] !== null).length < 2) out.push(`«${name}» tiene menos de 2 datos.`); });
    return out;
  },
});
