// Picks the portal category of a story from its own words, so the editor never
// has to hunt for the category picker: a rumour about Duván Vergara and Junior
// is "Fútbol" (never "Mercados" — that one is finance).

export interface CategoryOption { id: string; name: string; slug?: string }
export interface CategoryGroupOption { id: string; name: string; categories: CategoryOption[] }

const fold = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Words that only appear in that sport's news (by category slug). */
const SPORT_WORDS: Record<string, RegExp> = {
  futbol: /\b(futbol\w*|gol(?:es|eador\w*)?|fichaje\w*|delantero|extremo|volante|portero|arquero|defensa central|dimayor|betplay|liga aguila|champions|libertadores|sudamericana|premier league|laliga|serie a|bundesliga|ligue 1|seleccion colombia|eliminatorias|mundial de clubes|copa america|tecnico|director tecnico|estadio|hinchas?|penal|arbitr\w*|var|atletico nacional|millonarios|junior|america de cali|deportivo cali|santa fe|once caldas|medellin|tolima|real madrid|barcelona|racing|boca|river)\b/g,
  baloncesto: /\b(nba|baloncesto|basquet\w*|basket\w*|canasta\w*|triples?|rebotes?|acb|euroliga|lakers|celtics|warriors)\b/g,
  tenis: /\b(tenis\w*|atp|wta|grand slam|wimbledon|roland garros|us open|abierto de australia|raqueta)\b/g,
  motor: /\b(formula 1|f1|gran premio|motogp|piloto\w*|verstappen|nascar|indycar|rally)\b/g,
  "ufc-mma": /\b(ufc|mma|octagono|artes marciales mixtas)\b/g,
  beisbol: /\b(beisbol|mlb|jonron\w*|pitcher|lanzador|serie mundial)\b/g,
  "futbol-americano": /\b(nfl|super bowl|touchdown|quarterback|mariscal de campo)\b/g,
  ciclismo: /\b(ciclismo|ciclista\w*|tour de francia|giro de italia|vuelta a espana|etapa reina|peloton|egan|nairo)\b/g,
  atletismo: /\b(atletismo|maraton\w*|100 metros|salto (?:largo|alto|triple)|lanzamiento de|diamond league)\b/g,
  esports: /\b(esports|e-sports|league of legends|valorant|counter-strike|dota)\b/g,
  golf: /\b(golf\w*|pga|masters de augusta|hoyo en uno)\b/g,
  natacion: /\b(natacion|nadador\w*|piscina)\b/g,
  voleibol: /\b(voleibol|voley\w*)\b/g,
  boxeo: /\b(boxeo|boxeador\w*|nocaut|knockout|peso (?:pesado|pluma|welter|medio))\b/g,
};

/** The best category for a story, or null when nothing in it points anywhere. */
export function suggestCategory(groups: CategoryGroupOption[], story: { title: string; excerpt?: string; tags?: string[]; body?: string }): CategoryOption | null {
  const parts: [string, number][] = [[fold(story.title), 3], [fold((story.tags ?? []).join(" · ")), 2], [fold(`${story.excerpt ?? ""} ${(story.body ?? "").slice(0, 3000)}`), 1]];
  let best: { c: CategoryOption; score: number } | null = null;
  for (const group of groups) {
    for (const c of group.categories) {
      const slug = c.slug ?? fold(c.name).replace(/[^a-z0-9]+/g, "-");
      const words = SPORT_WORDS[slug];
      const name = new RegExp(`\\b${fold(c.name).replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}\\b`, "g");
      let score = 0;
      for (const [text, weight] of parts) {
        score += (text.match(name)?.length ?? 0) * weight * 2;
        if (words) score += (text.match(words)?.length ?? 0) * weight;
      }
      if (score > 0 && (!best || score > best.score)) best = { c, score };
    }
  }
  return best?.c ?? null;
}
