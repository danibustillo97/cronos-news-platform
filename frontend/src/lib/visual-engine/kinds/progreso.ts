// Progreso: how far someone is from a record or target. First row = where
// they are, second = the target, any more = milestones on the way. The
// distance ("faltan 6") is computed by NEXUS.

import { esc, fmt, numberOf, registerVisual, type Visual } from "../core";

export function progress(v: Visual): { now: { label: string; raw: string; value: number }; goal: { label: string; raw: string; value: number }; marks: { label: string; raw: string; value: number }[] } {
  const rows = v.rows.map(([label, raw]) => ({ label, raw, value: numberOf(raw) ?? 0 }));
  return { now: rows[0], goal: rows[1], marks: rows.slice(2) };
}

registerVisual({
  kind: "progreso", label: "Camino al récord", family: "rendimiento",
  purpose: "Cuánto le falta para un récord o una meta, con los hitos del camino.",
  aliases: ["meta", "objetivo", "camino", "record", "récord"],
  columns: ["Concepto", "Valor"], minCells: 2, minRows: 2, maxRows: 5,
  exampleTitle: "Título corto", example: [["Lleva", "14"], ["Récord de la liga", "20"], ["Su mejor temporada", "12"]],
  rule: "Primera fila: dónde está hoy. Segunda: la meta o el récord. Más filas: hitos intermedios. Lo que falta lo calcula NEXUS",
  normalize: (rows) => rows.filter((r) => numberOf(r[1]) !== null),
  render: (v) => {
    const { now, goal, marks } = progress(v);
    const scale = Math.max(goal.value, now.value, ...marks.map((m) => m.value)) || 1;
    const at = (x: number) => Math.max(0, Math.min(100, (x / scale) * 100));
    const left = goal.value - now.value;
    const status = left > 0 ? `Faltan <b>${esc(fmt(left))}</b>` : left === 0 ? "<b>Igualado</b>" : `Superado por <b>${esc(fmt(-left))}</b>`;
    const ticks = [...marks, goal].map((m, i) =>
      `<span class="nx-pg-mark${m === goal ? " nx-pg-goal" : ""}" style="left:${at(m.value).toFixed(1)}%"><i></i><span class="nx-pg-mark-t${i % 2 ? " nx-pg-low" : ""}"><b>${esc(m.raw)}</b> ${esc(m.label)}</span></span>`).join("");
    return `<div class="nx-pg"><div class="nx-pg-top"><span class="nx-pg-now"><b>${esc(now.raw)}</b> ${esc(now.label)}</span><span class="nx-pg-left">${status}</span></div>`
      + `<div class="nx-pg-track"><span class="nx-pg-fill" style="width:${at(now.value).toFixed(1)}%"></span>${ticks}</div>`
      + `<p class="nx-pg-note">${esc(fmt((now.value / (goal.value || 1)) * 100, 0))}% del objetivo · cálculo NEXUS</p></div>`;
  },
  describe: (v) => {
    const { now, goal } = progress(v);
    const left = goal.value - now.value;
    return `${now.label}: ${now.raw}. ${goal.label}: ${goal.raw}. ${left > 0 ? `Faltan ${fmt(left)}.` : left === 0 ? "Lo ha igualado." : `Lo supera por ${fmt(-left)}.`}`;
  },
});
