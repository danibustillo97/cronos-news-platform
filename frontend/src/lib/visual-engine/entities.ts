import { fold, sides, type Visual } from "./core";
import { duelProfile, scoreboard } from "./kinds/classic";
import type { TeamDirectory } from "./teams";

export interface EntityIssue {
  level: "error" | "warn";
  message: string;
}

const norm = (value: string) => fold(value).replace(/[^a-z0-9]/g, "");

/**
 * Cross-checks team/selection identities against the official directory used
 * by article visuals. Unknown names remain warnings, never guessed.
 */
export function validateTeamEntities(v: Visual, directory: TeamDirectory): EntityIssue[] {
  const issues: EntityIssue[] = [];
  const hasVs = /\s+(?:vs\.?|versus|contra|frente a|-)\s+/i.test(v.title);
  const [a, b] = hasVs ? sides(v.title) : [v.title, ""];
  const teamA = directory.match(a);
  const teamB = b ? directory.match(b) : null;

  if (hasVs && (!teamA || !teamB)) {
    issues.push({ level: "warn", message: `No se pudo resolver uno de los equipos/selecciones del título en el directorio oficial: «${!teamA ? a : b}». Revisa el nombre o confirma la entidad manualmente.` });
  }

  if (v.kind === "marcador") {
    const s = scoreboard(v);
    for (const [sideName, expected, label] of [[s.home[0], teamA, "local"], [s.away[0], teamB, "visitante"]] as const) {
      if (!expected) continue;
      const actual = directory.match(sideName);
      if (actual && actual.id !== expected.id) {
        issues.push({ level: "error", message: `El equipo del marcador («${sideName}») no corresponde al lado ${label} del título («${expected.name}»).` });
      } else if (!actual) {
        issues.push({ level: "warn", message: `No se pudo verificar el equipo «${sideName}» del marcador en el directorio oficial.` });
      }
    }
  }

  if (v.kind === "flujo" && teamA && teamB) {
    for (const [minute, name] of v.rows) {
      const actual = directory.match(name);
      if (actual && actual.id !== teamA.id && actual.id !== teamB.id) {
        issues.push({ level: "error", message: `El evento del ${minute} está atribuido a «${name}», que no es ninguno de los dos equipos del partido.` });
      } else if (!actual && name.trim()) {
        issues.push({ level: "warn", message: `No se pudo resolver «${name}» como equipo del evento en el directorio oficial.` });
      }
    }
  }

  if (v.kind === "historial" && teamA && teamB) {
    for (const row of v.rows) {
      const competition = (row[2] ?? "").trim();
      if (competition && directory.match(competition)) {
        issues.push({ level: "warn", message: `«${competition}» aparece en la columna de competición y coincide con un equipo del directorio; verifica que el torneo esté bien identificado.` });
      }
    }
  }

  if (v.kind === "comparativa") {
    const duel = duelProfile(v);
    if (duel) {
      for (const side of duel) {
        if (side.club && !directory.match(side.club)) {
          issues.push({ level: "warn", message: `No se pudo verificar el club «${side.club}» asociado a ${side.name} en el directorio oficial.` });
        }
      }
    } else if (hasVs && teamA && teamB) {
      for (const [label, left, right] of v.rows) {
        if (/^(club|equipo)$/i.test(fold(label.trim()))) continue;
        const l = directory.match(left ?? "");
        const r = directory.match(right ?? "");
        if (l && r && (l.id !== teamA.id || r.id !== teamB.id)) {
          issues.push({ level: "error", message: `La fila «${label}» atribuye valores a equipos distintos de los lados del título.` });
        }
      }
    }
  }

  return issues;
}

/** Player names are resolved separately against the live player directory. */
export function playerNamesInVisual(v: Visual): string[] {
  if (v.kind === "ficha" && v.title.trim()) return [v.title.trim()];
  if (v.kind === "comparativa" && duelProfile(v)) return sides(v.title).filter(Boolean);
  return [];
}

export function exactEntityName(a: string, b: string): boolean {
  return norm(a) === norm(b);
}

export interface CompetitionRef { id: string; name: string; aliases?: string[] }

/** Resolves explicit competition cells against the backend's curated directory. */
export function validateCompetitionEntities(v: Visual, competitions: CompetitionRef[]): EntityIssue[] {
  if (v.kind !== "historial") return [];
  const known = competitions.flatMap((competition) => [competition.name, ...(competition.aliases ?? [])]
    .map((name) => ({ id: competition.id, name })));
  const issues: EntityIssue[] = [];
  for (const row of v.rows) {
    const raw = (row[2] ?? "").trim();
    if (!raw) continue;
    const match = known.find((item) => exactEntityName(item.name, raw));
    if (!match) {
      issues.push({ level: "warn", message: `La competición «${raw}» no coincide exactamente con el directorio de referencia. Comprueba su nombre oficial; puede tratarse de un torneo aún no catalogado.` });
    }
  }
  return issues;
}
