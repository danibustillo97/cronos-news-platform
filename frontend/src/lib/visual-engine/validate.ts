// Pre-publish checks for the visuals of one article: provenance, kind rules
// and cross-checks between visuals (a match flow must end on the scoreboard).

import { getSpec, numberOf, visualFromSource, type Visual } from "./core";
import { scoreboard } from "./kinds/classic";
import { flowFinal } from "./kinds/flujo";

export interface VisualIssue {
  /** Index of the visual among the article's visuals. */
  index: number;
  label: string;
  level: "error" | "aviso";
  message: string;
}

export function validateVisual(v: Visual): string[] {
  const spec = getSpec(v.kind);
  const out: string[] = [];
  if (!v.source) out.push("Sin procedencia: indica «Fuente:», «Oficial:» o «Cálculo:».");
  out.push(...(spec.checks?.(v) ?? []));
  return out;
}

export function validateVisuals(sources: string[]): VisualIssue[] {
  const issues: VisualIssue[] = [];
  const parsed = sources.map((s) => visualFromSource(s));
  parsed.forEach((v, index) => {
    if (!v) { issues.push({ index, label: "Gráfico", level: "error", message: "No se puede leer: revisa el formato de las filas." }); return; }
    const label = `${getSpec(v.kind).label}${v.title ? ` · ${v.title}` : ""}`;
    for (const message of validateVisual(v)) {
      issues.push({ index, label, level: v.kind === "campo" && !v.source || /repite los nombres de los equipos como valores/i.test(message) ? "error" : "aviso", message });
    }
  });
  // A flow and a scoreboard of the same match must agree.
  const board = parsed.find((v): v is Visual => v?.kind === "marcador");
  parsed.forEach((v, index) => {
    if (!v || v.kind !== "flujo" || !board) return;
    const fin = flowFinal(v);
    const s = scoreboard(board);
    const goals: [number, number] = [numberOf(s.home[1]) ?? -1, numberOf(s.away[1]) ?? -1];
    if (fin && (fin[0] !== goals[0] || fin[1] !== goals[1])) {
      issues.push({ index, label: "El partido, minuto a minuto", level: "error", message: `Los goles listados dan ${fin[0]}–${fin[1]}, pero el marcador dice ${goals[0]}–${goals[1]}.` });
    }
  });
  return issues;
}
