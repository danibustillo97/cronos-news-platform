// Distribución: the parts of a whole (how 27 goals were scored, where a
// club's budget goes). One stacked bar + a legend with the shares, which are
// computed by NEXUS from the listed values (and labelled as such).

import { delay, esc, fmt, numberOf, registerVisual, type Visual } from "../core";

export function shares(v: Visual): { label: string; raw: string; value: number; share: number }[] {
  const parts = v.rows.map(([label, raw]) => ({ label, raw, value: Math.max(0, numberOf(raw) ?? 0) }));
  const total = parts.reduce((s, p) => s + p.value, 0);
  return parts.map((p) => ({ ...p, share: total ? (p.value / total) * 100 : 0 }));
}

registerVisual({
  kind: "distribucion", label: "Cómo se reparte", family: "rendimiento",
  purpose: "Las partes de un total: tipos de gol, minutos por competición, origen de los puntos.",
  aliases: ["reparto", "desglose", "composicion", "partes"],
  columns: ["Parte", "Valor"], minCells: 2, minRows: 2, maxRows: 6,
  exampleTitle: "Cómo marcó sus 27 goles", example: [["Pie derecho", "15"], ["Pie izquierdo", "7"], ["Cabeza", "5"]],
  rule: "Las partes deben sumar el total real (de 2 a 6 partes). Los porcentajes los calcula NEXUS.",
  interaction: "Toca una parte para resaltarla.",
  normalize: (rows) => rows.filter((r) => numberOf(r[1]) !== null),
  render: (v) => {
    const parts = shares(v);
    const total = parts.reduce((s, p) => s + p.value, 0);
    const bar = parts.map((p, i) =>
      `<span class="nx-seg nx-c${i}" data-nx-i="${i}" style="flex-grow:${p.value};${delay(i)}">${p.share >= 9 ? `<span>${fmt(p.share, 0)}%</span>` : ""}</span>`).join("");
    const key = parts.map((p, i) =>
      `<li class="nx-c${i}" data-nx-i="${i}" tabindex="0"><i></i><span class="nx-dist-name">${esc(p.label)}</span><span class="nx-dist-val">${esc(p.raw)}</span><span class="nx-dist-pct">${fmt(p.share)}%</span></li>`).join("");
    return `<div class="nx-dist"><div class="nx-dist-bar" aria-hidden="true">${bar}</div><ul class="nx-dist-key">${key}</ul>`
      + `<p class="nx-dist-total">Total: <b>${esc(fmt(total))}</b> · porcentajes calculados por NEXUS</p></div>`;
  },
  describe: (v) => {
    const parts = shares(v);
    return `${v.title ? `${v.title}: ` : ""}${parts.map((p) => `${p.label} ${p.raw} (${fmt(p.share, 0)}%)`).join(", ")}.`;
  },
  checks: (v) => (/\d/.test(v.title) && numberOf(v.title) !== null && Math.abs(numberOf(v.title)! - shares(v).reduce((s, p) => s + p.value, 0)) > 0.01
    ? [`Las partes suman ${fmt(shares(v).reduce((s, p) => s + p.value, 0))}, pero el título dice ${numberOf(v.title)}.`]
    : []),
});
