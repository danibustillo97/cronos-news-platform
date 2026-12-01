// Team search for the reel crest picker (any word of the name, short name, city or code).

import type { Team, TeamDirectory } from "@/lib/visual-engine/teams";

const fold = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Teams whose name, short name or city contains every word of the query. */
export function searchTeams(dir: TeamDirectory | null, query: string, max = 8): Team[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!dir || !words.length) return [];
  const seen = new Set<string>();
  const out: Team[] = [];
  for (const t of dir.teams) {
    const hay = fold(`${t.name} ${t.short} ${t.location} ${t.abbr}`);
    if (!words.every((w) => hay.includes(w)) || seen.has(t.id)) continue;
    seen.add(t.id);
    out.push(t);
  }
  // Exact starts first, then shorter names.
  const q = fold(query);
  return out.sort((a, b) => Number(!fold(a.name).startsWith(q)) - Number(!fold(b.name).startsWith(q)) || a.name.length - b.name.length).slice(0, max);
}
