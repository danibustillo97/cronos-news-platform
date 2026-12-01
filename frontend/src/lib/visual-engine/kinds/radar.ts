// Radar: a player's (or two players') profile across 3–8 metrics on a 0–100
// scale (percentiles or ratings from a named provider). SVG polygon + a
// readable list of the same numbers; the legend toggles each series.

import { esc, fmt, hasSides, numberOf, registerVisual, sides, type Visual } from "../core";

export interface RadarData { series: string[]; metrics: { label: string; values: (number | null)[]; raw: string[] }[] }

export function radar(v: Visual): RadarData {
  const two = v.rows.some((r) => r[2]?.trim());
  const series = two ? (hasSides(v.title) ? sides(v.title) : ["A", "B"]) : [v.title?.trim() || "Perfil"];
  return {
    series,
    metrics: v.rows.map((r) => {
      const raw = series.map((_, i) => (r[i + 1] ?? "").trim());
      return { label: r[0], raw, values: raw.map((x) => { const n = numberOf(x); return n === null ? null : Math.max(0, Math.min(100, n)); }) };
    }),
  };
}

const C = 120;
const R = 78;

function point(i: number, n: number, value: number): [number, number] {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const r = (R * value) / 100;
  return [C + r * Math.cos(a), C + r * Math.sin(a)];
}

const pts = (list: [number, number][]) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

registerVisual({
  kind: "radar", label: "Perfil", family: "rendimiento",
  purpose: "El perfil de un jugador (o dos) en varias métricas de 0 a 100, de un vistazo.",
  aliases: ["telaraña", "telarana", "perfil", "atributos", "percentiles"],
  columns: ["Métrica", "Valor A (0-100)", "Valor B (opcional)"], minCells: 2, minRows: 3, maxRows: 8,
  exampleTitle: "Jugador A vs Jugador B", example: [["Goles", "88", "74"], ["Asistencias", "61", "80"], ["Regates", "70", "52"], ["Duelos ganados", "45", "66"], ["Pases clave", "77", "71"]],
  rule: "De 3 a 8 métricas en escala 0-100 (percentil frente a su posición o puntuación del proveedor, nunca estimada). Una columna por jugador",
  interaction: "Toca un nombre de la leyenda para mostrar u ocultar su perfil.",
  normalize: (rows) => rows.filter((r) => numberOf(r[1] ?? "") !== null),
  render: (v) => {
    const d = radar(v);
    const n = d.metrics.length;
    const rings = [25, 50, 75, 100].map((p) => `<polygon class="nx-rd-ring" points="${pts(d.metrics.map((_, i) => point(i, n, p)))}"></polygon>`).join("");
    const spokes = d.metrics.map((_, i) => { const [x, y] = point(i, n, 100); return `<line class="nx-rd-spoke" x1="${C}" y1="${C}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"></line>`; }).join("");
    const labels = d.metrics.map((m, i) => {
      const [x, y] = point(i, n, 118);
      const anchor = Math.abs(x - C) < 6 ? "middle" : x > C ? "start" : "end";
      return `<text class="nx-rd-label" x="${x.toFixed(1)}" y="${(y + 3).toFixed(1)}" text-anchor="${anchor}">${esc(m.label.length > 16 ? `${m.label.slice(0, 15)}…` : m.label)}</text>`;
    }).join("");
    const shapes = d.series.map((_, s) => {
      const list = d.metrics.map((m, i) => point(i, n, m.values[s] ?? 0));
      return `<polygon class="nx-rd-area nx-s${s}" points="${pts(list)}"></polygon>${list.map(([x, y]) => `<circle class="nx-rd-dot nx-s${s}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6"></circle>`).join("")}`;
    }).join("");
    const legend = `<div class="nx-legend" role="group" aria-label="Jugadores">${d.series.map((name, s) =>
      `<button type="button" class="nx-key nx-s${s}" data-nx-series="${s}" aria-pressed="true"><i></i>${esc(name)}</button>`).join("")}</div>`;
    const list = `<ul class="nx-rd-list">${d.metrics.map((m) =>
      `<li><span class="nx-rd-name">${esc(m.label)}</span>${m.raw.map((x, s) => `<span class="nx-rd-v nx-s${s}">${esc(x || "–")}</span>`).join("")}</li>`).join("")}</ul>`;
    return `<div class="nx-rd">${legend}<div class="nx-rd-grid"><svg class="nx-rd-svg" viewBox="-40 0 320 240" role="img" aria-label="Gráfico de radar">${rings}${spokes}${shapes}${labels}</svg>${list}</div></div>`;
  },
  describe: (v) => {
    const d = radar(v);
    return `${v.title ? `${v.title}: ` : ""}${d.metrics.map((m) => `${m.label} ${m.raw.filter(Boolean).join(" frente a ")}`).join(", ")} (escala 0-100).`;
  },
  checks: (v) => {
    const over = v.rows.flatMap((r) => r.slice(1)).map((x) => numberOf(x)).filter((n): n is number => n !== null && (n > 100 || n < 0));
    return over.length ? [`El radar usa escala 0-100 y hay ${over.length} valor(es) fuera (p. ej. ${fmt(over[0])}): usa percentiles o puntuaciones.`] : [];
  },
});
