// Historial: the head-to-head record of two sides. The editor lists the
// matches (score always from the first side's point of view); NEXUS counts
// wins, draws and goals, so the balance always matches the list.

import { delay, esc, registerVisual, sides, type Visual } from "../core";

export interface H2HMatch { date: string; a: number; b: number; raw: string; comp: string }

export function h2h(v: Visual): { a: string; b: string; matches: H2HMatch[]; wa: number; d: number; wb: number; ga: number; gb: number } {
  const [a, b] = sides(v.title);
  const matches: H2HMatch[] = [];
  for (const [date, score, comp] of v.rows) {
    const m = (score ?? "").match(/(\d+)\s*[-–:]\s*(\d+)/);
    if (m) matches.push({ date, a: Number(m[1]), b: Number(m[2]), raw: `${m[1]}–${m[2]}`, comp: comp?.trim() ?? "" });
  }
  const wa = matches.filter((x) => x.a > x.b).length;
  const wb = matches.filter((x) => x.b > x.a).length;
  return {
    a, b, matches, wa, wb, d: matches.length - wa - wb,
    ga: matches.reduce((s, x) => s + x.a, 0), gb: matches.reduce((s, x) => s + x.b, 0),
  };
}

registerVisual({
  kind: "historial", label: "Historial", family: "historia",
  purpose: "El cara a cara histórico entre dos equipos: quién gana más y los últimos duelos.",
  aliases: ["h2h", "precedentes", "antecedentes", "head to head"],
  columns: ["Fecha", "Marcador (A-B)", "Competición"], minCells: 2, minRows: 1, maxRows: 10,
  exampleTitle: "Equipo A vs Equipo B", example: [["Fecha", "2-1", "Liga"], ["Fecha", "0-0", "Copa"], ["Fecha", "1-3", "Liga"]],
  rule: "El marcador siempre desde el lado del primer equipo del título (A-B), del más reciente al más antiguo. El balance lo calcula NEXUS",
  needsSides: true,
  normalize: (rows) => rows.length ? rows : null, // Keep malformed rows for the semantic quality gate.
  render: (v) => {
    const h = h2h(v);
    const n = h.matches.length || 1;
    const seg = (cls: string, count: number, label: string) => count
      ? `<span class="nx-h2h-seg ${cls}" style="flex-grow:${count}"><b>${count}</b><span>${label}</span></span>` : "";
    const bar = `<div class="nx-h2h-bar">${seg("nx-h2h-a", h.wa, h.wa === 1 ? "victoria" : "victorias")}${seg("nx-h2h-d", h.d, h.d === 1 ? "empate" : "empates")}${seg("nx-h2h-b", h.wb, h.wb === 1 ? "victoria" : "victorias")}</div>`;
    const names = `<div class="nx-h2h-names"><span class="nx-h2h-na">${esc(h.a)}</span><span class="nx-h2h-total">${h.matches.length} partido${h.matches.length === 1 ? "" : "s"}</span><span class="nx-h2h-nb">${esc(h.b)}</span></div>`;
    const list = `<ol class="nx-h2h-list">${h.matches.map((m, i) => {
      const cls = m.a > m.b ? "nx-h2h-a" : m.b > m.a ? "nx-h2h-b" : "nx-h2h-d";
      return `<li style="${delay(i)}"><span class="nx-h2h-date">${esc(m.date)}</span><span class="nx-h2h-score ${cls}">${esc(m.raw)}</span><span class="nx-h2h-comp">${esc(m.comp)}</span></li>`;
    }).join("")}</ol>`;
    return `<div class="nx-h2h">${names}${bar}<p class="nx-h2h-goals">Goles: <b>${h.ga}</b> – <b>${h.gb}</b> · ${(h.ga / n).toFixed(1).replace(".", ",")} – ${(h.gb / n).toFixed(1).replace(".", ",")} por partido · balance calculado por NEXUS</p>${list}</div>`;
  },
  describe: (v) => {
    const h = h2h(v);
    return `En ${h.matches.length} partidos, ${h.a} ganó ${h.wa}, ${h.b} ganó ${h.wb} y empataron ${h.d}. Goles: ${h.ga} a ${h.gb}.`;
  },
});
