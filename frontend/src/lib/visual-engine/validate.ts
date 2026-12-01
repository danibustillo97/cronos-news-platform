// Pre-publish checks for the visuals of one article: provenance, kind rules
// and cross-checks between visuals (a match flow must end on the scoreboard).

import { fold, getSpec, hasSides, numberOf, sides, visualFromSource, type Visual } from "./core";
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
  if (v.kind === "marcador") {
    const teams = v.rows.filter((r) => numberOf(r[1]) !== null && !/^\\d+['’]?$/.test(r[0])).slice(0, 2);
    if (teams.length === 2 && fold(teams[0][0].trim()) === fold(teams[1][0].trim())) {
      out.push("El marcador asigna los dos goles al mismo equipo: revisa los nombres de local y visitante.");
    }
    if (teams.some((r) => (numberOf(r[1]) ?? -1) < 0 || !Number.isInteger(numberOf(r[1]) ?? NaN))) {
      out.push("El marcador contiene un valor que no es un número entero de goles.");
    }
  }
  if (v.kind === "historial") {
    const invalid = v.rows.find((r) => !/^\\d{1,2}\\s*[-–:]\\s*\\d{1,2}$/.test((r[1] ?? "").trim()));
    if (invalid) out.push("El historial contiene un marcador con formato inválido; usa A-B desde el punto de vista del primer equipo.");
  }
  if (v.kind === "alineacion") {
    const names = v.rows.flatMap((r) => (r[1] ?? "").split(/[,;/]/).map((x) => fold(x.replace(/^\\d{1,2}[.\\s-]+/, "").replace(/\\((c|cap|capitán|capitan)\\)|\\*$/gi, "").trim())).filter(Boolean));
    if (new Set(names).size !== names.length) out.push("La alineación repite al menos un jugador.");
  }
  return out;
}

export function isBlockingVisualIssue(message: string): boolean {
  return /repite los nombres de los equipos como valores|gol(es)? con un equipo que no coincide|remate tiene un xg fuera|marcador asigna los dos goles al mismo equipo|marcador contiene un valor que no es un número entero|historial contiene un marcador con formato inválido|alineación repite al menos un jugador/i.test(message);
}

function sameMatch(a: Visual, b: Visual): boolean {
  if (!hasSides(a.title) || !hasSides(b.title)) return false;
  const [aa, ab] = sides(a.title);
  const [ba, bb] = sides(b.title);
  const norm = (s: string) => fold(s).replace(/[^a-z0-9]/g, "");
  return norm(aa) === norm(ba) && norm(ab) === norm(bb);
}

export function validateVisuals(sources: string[]): VisualIssue[] {
  const issues: VisualIssue[] = [];
  const parsed = sources.map((s) => visualFromSource(s));
  parsed.forEach((v, index) => {
    if (!v) { issues.push({ index, label: "Gráfico", level: "error", message: "No se puede leer: revisa el formato de las filas." }); return; }
    const label = `${getSpec(v.kind).label}${v.title ? ` · ${v.title}` : ""}`;
    for (const message of validateVisual(v)) {
      issues.push({ index, label, level: isBlockingVisualIssue(message) || (v.kind === "campo" && !v.source) ? "error" : "aviso", message });
    }
  });
  // A flow and a scoreboard of the same match must agree.
  const boards = parsed.filter((v): v is Visual => v?.kind === "marcador");
  parsed.forEach((v, index) => {
    if (!v || v.kind !== "flujo") return;
    const board = boards.find((candidate) => sameMatch(v, candidate));
    if (!board) return;
    const fin = flowFinal(v);
    const s = scoreboard(board);
    const goals: [number, number] = [numberOf(s.home[1]) ?? -1, numberOf(s.away[1]) ?? -1];
    if (fin && (fin[0] !== goals[0] || fin[1] !== goals[1])) {
      issues.push({ index, label: "El partido, minuto a minuto", level: "error", message: `Los goles listados dan ${fin[0]}–${fin[1]}, pero el marcador dice ${goals[0]}–${goals[1]}.` });
    }
  });
  return issues;
}
