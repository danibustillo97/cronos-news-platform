// Image prompts built from the STORY, not from a template.
//
// What changed and why:
//  * Context: the prompt carries the facts of this story — teams and their
//    exact kit colours (from the team directory), competition, stadium,
//    night/rain, score, the decisive moment — so the image could only belong
//    to this news item.
//  * Variety: each story type has several compositions, and lens, light and
//    colour grade rotate by headline, so two crónicas never get the same shot.
//  * Real logos and exact words: image generators invent crests and misspell
//    text. The AI paints ONLY the scene (no text, no logos); NEXUS then lays
//    the REAL crests and the exact headline on top (cover/compose.ts, reels).
//  * Real-looking photography (not illustration/3D), and no recognisable real
//    people: a fabricated photo of a real player misleads readers and is a
//    likeness-rights risk; players appear from behind, in silhouette or blur.
//  * Formats: cover 3:2 (1536×1024) with a clean area for the headline; reel
//    9:16 (1024×1536) keeping the app-interface zones calm; reel backgrounds
//    come as a consistent SERIES (same look) for all scenes.

import { isTextBlock, plainText, type Block } from "./blockModel";
import { readStory, type StoryContext } from "@/lib/visual-engine/intel";

export type ImageModel = "chatgpt" | "midjourney";
export type ImagePurpose = "cover" | "body" | "reel";

export interface TeamColors { name: string; colors: string[] }

export interface ImagePromptInput {
  title: string;
  excerpt: string;
  blocks: Block[];
  tags: string[];
  category: string | null;
  /** Hint from the AI draft for a body image ([IMAGEN n] placeholder). */
  suggestion?: string;
  purpose?: ImagePurpose;
  /** Cover art direction from the AI answer (=== PORTADA ===). */
  coverScene?: string;
  /** Headline NEXUS will lay on the image; default: the headline's first clause. */
  overlay?: string;
  /** Teams of the story with their official colours (team directory). */
  teams?: TeamColors[];
}

export interface ImagePrompt {
  scene: SceneId;
  prompt: string;
  alt: string;
  caption: string;
  /** Headline NEXUS lays on the image afterwards (never painted by the AI). */
  overlay: string;
}

// ── Story facts ────────────────────────────────────────────────────────────

type SceneId = StoryContext;

function fold(text: string): string {
  return text.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const COMPETITIONS: [RegExp, string, string][] = [
  [/liga betplay|liga colombiana|fpc\b|dimayor/, "la Liga BetPlay de Colombia", "Colombian league"],
  [/copa betplay|copa colombia/, "la Copa Colombia", "Colombian cup"],
  [/libertadores/, "la Copa Libertadores", "Copa Libertadores"],
  [/sudamericana/, "la Copa Sudamericana", "Copa Sudamericana"],
  [/champions/, "la Champions League", "UEFA Champions League"],
  [/europa league/, "la Europa League", "Europa League"],
  [/premier league|premier/, "la Premier League", "Premier League"],
  [/laliga|la liga\b/, "LaLiga", "LaLiga"],
  [/serie a\b/, "la Serie A", "Serie A"],
  [/bundesliga/, "la Bundesliga", "Bundesliga"],
  [/copa america/, "la Copa América", "Copa America"],
  [/eliminatoria/, "las Eliminatorias", "World Cup qualifiers"],
  [/mundial de clubes/, "el Mundial de Clubes", "Club World Cup"],
  [/mundial|copa del mundo/, "el Mundial", "World Cup"],
];

const VENUES: [RegExp, string][] = [
  [/el campin|nemesio camacho/, "el estadio El Campín de Bogotá"],
  [/atanasio girardot/, "el estadio Atanasio Girardot de Medellín"],
  [/metropolitano roberto melendez|metropolitano de barranquilla/, "el estadio Metropolitano de Barranquilla"],
  [/pascual guerrero/, "el estadio Pascual Guerrero de Cali"],
  [/palogrande/, "el estadio Palogrande de Manizales"],
  [/bernabeu/, "el estadio Santiago Bernabéu"],
  [/camp nou|montjuic/, "el estadio del Barcelona"],
  [/metropolitano/, "el estadio Metropolitano de Madrid"],
  [/wembley/, "el estadio de Wembley"],
  [/anfield/, "el estadio de Anfield"],
  [/old trafford/, "el estadio de Old Trafford"],
  [/maracana/, "el estadio Maracaná"],
  [/bombonera/, "La Bombonera"],
  [/monumental/, "el estadio Monumental"],
];

const ROLES: [RegExp, string, string][] = [
  [/\b(arquero|portero|guardameta)\b/, "un arquero con guantes", "a goalkeeper in gloves"],
  [/\b(tecnico|entrenador|dt)\b/, "un entrenador en la zona técnica", "a coach in the technical area"],
  [/\b(capitan)\b/, "un capitán con el brazalete", "a captain wearing the armband"],
  [/\b(goleador|delantero|ariete|hat-?trick|doblete)\b/, "un delantero", "a striker"],
  [/\b(defensa|central|lateral)\b/, "un defensor", "a defender"],
];

export interface StoryFacts {
  context: StoryContext;
  teams: { name: string; kitEs: string; kitEn: string }[];
  competition: { es: string; en: string } | null;
  venue: string | null;
  score: string | null;
  night: boolean;
  rain: boolean;
  derby: boolean;
  final: boolean;
  comeback: boolean;
  role: { es: string; en: string } | null;
}

// Kit colours by name (when the team directory isn't loaded). Colours only, never crests.
const TEAM_COLORS: { names: string[]; es: string; en: string }[] = [
  { names: ["millonarios"], es: "azul y blanco", en: "blue and white" },
  { names: ["atletico nacional", "nacional"], es: "verde y blanco", en: "green and white" },
  { names: ["america de cali"], es: "rojo", en: "red" },
  { names: ["santa fe"], es: "rojo y blanco", en: "red and white" },
  { names: ["junior"], es: "rayas rojas y blancas con detalles azules", en: "red and white stripes with blue details" },
  { names: ["deportivo cali"], es: "verde y blanco", en: "green and white" },
  { names: ["once caldas"], es: "blanco con detalles rojos y negros", en: "white with red and black details" },
  { names: ["medellin", "dim"], es: "rojo y azul", en: "red and blue" },
  { names: ["tolima"], es: "vinotinto y dorado", en: "wine red and gold" },
  { names: ["bucaramanga"], es: "amarillo y verde", en: "yellow and green" },
  { names: ["seleccion colombia", "seleccion colombiana"], es: "amarillo, azul y rojo", en: "yellow, blue and red" },
  { names: ["real madrid"], es: "blanco", en: "all white" },
  { names: ["barcelona", "barca"], es: "azulgrana (azul y granate)", en: "deep blue and garnet" },
  { names: ["atletico de madrid"], es: "rayas rojas y blancas", en: "red and white stripes" },
  { names: ["manchester city"], es: "celeste", en: "sky blue" },
  { names: ["manchester united"], es: "rojo", en: "red" },
  { names: ["liverpool"], es: "rojo", en: "red" },
  { names: ["arsenal"], es: "rojo con mangas blancas", en: "red with white sleeves" },
  { names: ["chelsea"], es: "azul rey", en: "royal blue" },
  { names: ["bayern"], es: "rojo y blanco", en: "red and white" },
  { names: ["dortmund"], es: "amarillo y negro", en: "yellow and black" },
  { names: ["juventus"], es: "rayas blancas y negras", en: "black and white stripes" },
  { names: ["inter de milan", "inter"], es: "rayas negras y azules", en: "black and blue stripes" },
  { names: ["milan"], es: "rayas rojas y negras", en: "red and black stripes" },
  { names: ["boca"], es: "azul y amarillo", en: "blue and gold" },
  { names: ["river plate", "river"], es: "blanco con banda roja diagonal", en: "white with a red diagonal sash" },
  { names: ["estudiantes"], es: "rayas rojas y blancas", en: "red and white stripes" },
  { names: ["seleccion argentina", "argentina"], es: "rayas celestes y blancas", en: "sky-blue and white stripes" },
  { names: ["brasil", "selecao"], es: "amarillo y verde", en: "yellow and green" },
  { names: ["flamengo"], es: "rayas rojas y negras", en: "red and black stripes" },
  { names: ["palmeiras"], es: "verde", en: "green" },
];

export function detectColors(text: string, max = 2): { es: string[]; en: string[]; names: string[] } {
  const t = fold(text);
  // Longest names claim their span first, so "Inter de Milán" is never also "Milan".
  const names = TEAM_COLORS.flatMap((team) => team.names.map((name) => ({ team, name })))
    .sort((a, b) => b.name.length - a.name.length);
  const claimed: [number, number][] = [];
  const firstAt = new Map<(typeof TEAM_COLORS)[number], { at: number; name: string }>();
  for (const { team, name } of names) {
    const re = new RegExp(`(^|[^a-z0-9])(${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})(?=$|[^a-z0-9])`, "g");
    for (const m of t.matchAll(re)) {
      const start = (m.index ?? 0) + m[1].length;
      const end = start + name.length;
      if (claimed.some(([a, b]) => start < b && end > a)) continue;
      claimed.push([start, end]);
      const prev = firstAt.get(team);
      // The name as written in the source (fold keeps positions for Latin text): "América de Cali", not "america de cali".
      if (!prev || start < prev.at) firstAt.set(team, { at: start, name: text.slice(start, end) || name });
    }
  }
  const hits = [...firstAt.entries()].sort((a, b) => a[1].at - b[1].at).slice(0, max);
  return { es: hits.map(([h]) => h.es), en: hits.map(([h]) => h.en), names: hits.map(([, v]) => v.name) };
}

/** "#0033A0" -> "azul intenso (#0033A0)". Named so the generator gets both the idea and the exact value. */
function colorName(hex: string): { es: string; en: string } {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const max = Math.max(r, g, b); const min = Math.min(r, g, b);
  const l = (max + min) / 510; const d = max - min;
  let es = "gris"; let en = "grey";
  if (d < 24) { [es, en] = l > 0.85 ? ["blanco", "white"] : l < 0.18 ? ["negro", "black"] : ["gris", "grey"]; }
  else {
    const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    const deg = (h * 60 + 360) % 360;
    const names: [number, string, string][] = [[15, "rojo", "red"], [40, "naranja", "orange"], [65, "amarillo", "yellow"], [160, "verde", "green"], [200, "celeste", "sky blue"], [255, "azul", "blue"], [290, "morado", "purple"], [335, "granate", "maroon"], [361, "rojo", "red"]];
    [, es, en] = names.find(([lim]) => deg < lim)!;
    if (l < 0.3 && es === "azul") { es = "azul oscuro"; en = "navy"; }
  }
  return { es: `${es} (${hex.toUpperCase()})`, en: `${en} (${hex.toUpperCase()})` };
}

export function storyFacts(input: Pick<ImagePromptInput, "title" | "excerpt" | "blocks" | "tags" | "teams">): StoryFacts {
  const paragraphs = input.blocks.filter(isTextBlock).slice(0, 5).map((b) => plainText(b.html));
  const all = fold(`${input.title} ${input.excerpt} ${paragraphs.join(" ")} ${input.tags.join(" ")}`);
  const head = fold(`${input.title} ${input.excerpt}`);
  const context = readStory({ title: input.title, excerpt: input.excerpt, paragraphs }).context;
  const fromNames = detectColors(`${input.title} ${input.tags.join(" ")} ${input.excerpt}`);
  const teams = input.teams?.length
    ? input.teams.slice(0, 2).map((t) => {
      const named = t.colors.filter(Boolean).slice(0, 2).map(colorName);
      return { name: t.name, kitEs: named.map((c) => c.es).join(" con detalles ") || "sus colores", kitEn: named.map((c) => c.en).join(" with ") || "its colours" };
    })
    : fromNames.es.map((es, i) => ({ name: fromNames.names[i], kitEs: es, kitEn: fromNames.en[i] }));
  const comp = COMPETITIONS.find(([re]) => re.test(all));
  const venue = VENUES.find(([re]) => re.test(all))?.[1] ?? null;
  const score = head.match(/\b(\d{1,2})\s*[-–]\s*(\d{1,2})\b/);
  const role = ROLES.find(([re]) => re.test(head));
  return {
    context,
    teams,
    competition: comp ? { es: comp[1], en: comp[2] } : null,
    venue,
    score: score ? `${score[1]}-${score[2]}` : null,
    night: /\b(noche|nocturn|esta noche)\b/.test(all) || ["cronica", "previa", "polemica"].includes(context),
    rain: /\b(lluvia|aguacero|diluvio|bajo el agua)\b/.test(all),
    derby: /\b(clasico|derbi|derby)\b/.test(all),
    final: /\bfinal\b/.test(head),
    comeback: /\bremont/.test(head),
    role: role ? { es: role[1], en: role[2] } : null,
  };
}

/** Kept for callers/tests: the story type that drives the image. */
export function detectScene(text: string): SceneId {
  return readStory({ title: text, excerpt: "", paragraphs: [] }).context;
}

// ── Compositions per story type (several each: variety) ────────────────────

interface Shot { es: string; en: string; alt: string }

const SHOTS: Record<StoryContext, Shot[]> = {
  final: [
    { es: "el trofeo de campeón sobre un pedestal a un lado del túnel, con los dos equipos saliendo de espaldas hacia un estadio lleno, papelitos en el aire", en: "the champions' trophy on a plinth beside the tunnel, both teams walking out seen from behind into a packed stadium, ticker tape in the air", alt: "El trofeo junto al túnel antes de la final" },
    { es: "la tribuna completa dividida en los colores de los dos finalistas, mosaico gigante, bengalas, vista desde el centro del campo", en: "the whole stand split into both finalists' colours, a giant tifo, flares, seen from the centre of the pitch", alt: "Tribuna dividida en los colores de los finalistas" },
    { es: "dos capitanes de espaldas frente al árbitro en el centro del campo para el sorteo, el trofeo desenfocado al fondo, máxima tensión", en: "two captains seen from behind facing the referee at the centre circle for the coin toss, the trophy out of focus behind, maximum tension", alt: "Capitanes en el sorteo antes de la final" },
  ],
  cronica: [
    { es: "el instante exacto después del gol: el goleador corriendo hacia la tribuna con los brazos abiertos, visto de espaldas, compañeros persiguiéndolo, la tribuna explotando desenfocada", en: "the split second after the goal: the scorer sprinting towards the stand with arms wide, seen from behind, teammates chasing, the stand erupting out of focus", alt: "Jugador celebrando un gol frente a la tribuna" },
    { es: "un balón todavía dentro de la red con la malla deformada, el arquero tendido en el césped desenfocado en primer plano, reflectores detrás", en: "a ball still bulging the net, the goalkeeper lying on the grass out of focus in the foreground, floodlights behind", alt: "Balón dentro de la red tras un gol" },
    { es: "jugadores de los dos equipos al final del partido: unos celebrando abrazados, otros agachados con las manos en las rodillas, contraste entre ganadores y perdedores, vista lateral a ras de césped", en: "players of both teams at full time: some celebrating in an embrace, others crouched with hands on knees, contrast between winners and losers, side view at grass level", alt: "Final del partido: ganadores y perdedores sobre el césped" },
    { es: "la tribuna local vista desde el césped en el momento del gol: miles de hinchas saltando, bengalas y humo de colores, un jugador en silueta en primer plano", en: "the home stand seen from the pitch at the moment of the goal: thousands of fans jumping, flares and coloured smoke, a player silhouetted in the foreground", alt: "Hinchas celebrando un gol con bengalas" },
  ],
  previa: [
    { es: "el túnel de vestuarios minutos antes de salir: dos filas de jugadores de espaldas con las camisetas de cada equipo, la luz del estadio al fondo del túnel", en: "the players' tunnel minutes before walking out: two lines of players seen from behind in each team's kit, the stadium light at the end of the tunnel", alt: "Jugadores en el túnel antes de salir al campo" },
    { es: "el balón en el punto central bajo los reflectores, el estadio llenándose, bruma, sensación de cuenta regresiva", en: "the ball on the centre spot under floodlights, the stadium filling up, haze, a sense of countdown", alt: "Balón en el centro del campo antes del partido" },
    { es: "dos camisetas colgadas frente a frente en un vestuario vacío, una de cada equipo, luz lateral dramática", en: "two shirts hanging face to face in an empty dressing room, one of each team, dramatic side light", alt: "Camisetas de los dos equipos en el vestuario" },
  ],
  record: [
    { es: "un jugador de espaldas mirando hacia una tribuna gigante encendida, solo en el centro del campo, sensación de hito histórico, escala monumental", en: "a player seen from behind looking up at a huge lit stand, alone in the centre of the pitch, sense of a historic milestone, monumental scale", alt: "Jugador solo en el campo frente a la tribuna" },
    { es: "las botas de un jugador sobre el césped junto a un balón gastado, luz dorada rasante, detalle de las marcas de un largo camino", en: "a player's boots on the grass next to a worn ball, low golden light, detail of the marks of a long road", alt: "Botas y balón sobre el césped" },
  ],
  historica: [
    { es: "una mezcla fotográfica de época: un estadio antiguo en blanco y negro que se funde con el mismo estadio moderno a todo color, el mismo ángulo", en: "a photographic blend of eras: an old black-and-white stadium fading into the same modern stadium in full colour, same angle", alt: "Estadio antiguo y moderno fundidos" },
    { es: "dos camisetas de épocas distintas una junto a la otra sobre una banca de madera, luz de museo", en: "two shirts from different eras side by side on a wooden bench, museum lighting", alt: "Camisetas de dos épocas" },
  ],
  fichaje: [
    { es: "la camiseta nueva del club sostenida en alto ante la pared de prensa, flashes de cámaras, la persona que la sostiene de espaldas o fuera de foco", en: "the club's new shirt held up in front of the press backdrop, camera flashes, the person holding it seen from behind or out of focus", alt: "Presentación de una camiseta ante la prensa" },
    { es: "un contrato y un bolígrafo sobre una mesa con la camiseta del club doblada al lado, luz cálida de oficina, profundidad de campo mínima", en: "a contract and pen on a table with the club's folded shirt beside it, warm office light, minimal depth of field", alt: "Contrato y camiseta sobre la mesa" },
    { es: "un jugador de espaldas caminando por el túnel hacia el césped de su nuevo estadio, vistiendo la camiseta del club, luz al final del túnel", en: "a player seen from behind walking down the tunnel towards the pitch of his new stadium, wearing the club's shirt, light at the end of the tunnel", alt: "Nuevo jugador caminando hacia el campo" },
  ],
  mercado: [
    { es: "una camiseta del club colgada en una percha dentro de un vestuario en penumbra, con un rayo de luz que la ilumina a medias: algo que aún no se decide", en: "a club shirt on a hanger in a dim dressing room, half lit by a beam of light: something not yet decided", alt: "Camiseta colgada en un vestuario en penumbra" },
    { es: "la silueta de un jugador frente a una ventana de un aeropuerto con un avión despegando, de noche, maleta al lado", en: "a player's silhouette at an airport window with a plane taking off, at night, suitcase beside him", alt: "Silueta de un jugador en un aeropuerto" },
  ],
  lesion: [
    { es: "un futbolista en silueta sentado en el césped sujetándose la rodilla, el cuerpo médico acercándose desenfocado, luz dura", en: "a silhouetted footballer sitting on the pitch holding his knee, medical staff approaching out of focus, harsh light", alt: "Futbolista lesionado sobre el césped" },
    { es: "una camilla saliendo del campo vista desde atrás, compañeros con las manos en la cabeza al fondo, ambiente de preocupación", en: "a stretcher leaving the pitch seen from behind, teammates with hands on heads in the background, worried atmosphere", alt: "Camilla saliendo del campo" },
    { es: "detalle de una rodilla vendada y unas botas colgadas en un vestuario vacío, luz fría", en: "detail of a bandaged knee and boots hanging in an empty dressing room, cold light", alt: "Rodilla vendada en el vestuario" },
  ],
  polemica: [
    { es: "el árbitro de espaldas frente al monitor del VAR al borde del campo, jugadores desenfocados reclamando detrás, tensión", en: "the referee seen from behind at the VAR monitor by the pitch, out-of-focus players protesting behind, tension", alt: "Árbitro revisando el VAR" },
    { es: "una tarjeta roja levantada en primer plano a contraluz, el estadio borroso detrás, gesto definitivo", en: "a red card raised in the foreground against the light, the stadium blurred behind, a decisive gesture", alt: "Tarjeta roja levantada" },
    { es: "jugadores rodeando al árbitro en un círculo cerrado vistos desde arriba, sombras largas sobre el césped", en: "players surrounding the referee in a tight circle seen from above, long shadows on the grass", alt: "Jugadores rodeando al árbitro" },
  ],
  clasificacion: [
    { es: "vista cenital de un estadio lleno al atardecer, el campo como un tablero, sensación de carrera por la tabla", en: "overhead view of a packed stadium at sunset, the pitch like a board, a sense of a race up the table", alt: "Estadio lleno visto desde arriba" },
    { es: "jugadores de espaldas mirando el marcador del estadio al final del partido, unos celebran y otros no", en: "players seen from behind looking at the stadium scoreboard at full time, some celebrating, others not", alt: "Jugadores mirando el marcador" },
  ],
  tactica: [
    { es: "vista cenital estricta de un partido en juego con los jugadores formando la estructura del sistema, sombras largas, líneas del campo nítidas", en: "strict top-down view of a match in play with players forming the shape of the system, long shadows, sharp pitch lines", alt: "Vista cenital de un partido" },
    { es: "una pizarra táctica magnética con fichas en un vestuario, el entrenador de espaldas desenfocado", en: "a magnetic tactics board with counters in a dressing room, the coach seen from behind out of focus", alt: "Pizarra táctica en el vestuario" },
  ],
  trayectoria: [
    { es: "un jugador de espaldas saliendo del campo por última vez, el estadio aplaudiendo de pie, luz dorada", en: "a player seen from behind leaving the pitch one last time, the stadium on its feet applauding, golden light", alt: "Jugador despidiéndose del estadio" },
    { es: "unas botas viejas colgadas de un clavo sobre una pared con fotos borrosas de una carrera", en: "old boots hanging on a nail on a wall with blurred photos of a career", alt: "Botas colgadas en la pared" },
  ],
  declaraciones: [
    { es: "una sala de rueda de prensa con los micrófonos de varios medios en primer plano y la silla del protagonista desenfocada", en: "a press room with microphones from several outlets in the foreground and the speaker's chair out of focus", alt: "Micrófonos en una rueda de prensa" },
    { es: "un entrenador de espaldas en la zona técnica gesticulando hacia el campo, bajo la lluvia de luz de los reflectores", en: "a coach seen from behind in the technical area gesturing at the pitch, under the floodlights", alt: "Entrenador en la zona técnica" },
  ],
  general: [
    { es: "un balón sobre el césped de un estadio iluminado con la tribuna llena desenfocada, ambiente épico", en: "a ball on the grass of a lit stadium with a full stand out of focus, epic atmosphere", alt: "Balón en un estadio iluminado" },
    { es: "hinchas con bufandas en alto vistos desde atrás frente al campo, humo de colores", en: "fans with scarves raised seen from behind facing the pitch, coloured smoke", alt: "Hinchas con bufandas en la tribuna" },
  ],
};

const LENSES = [
  { es: "gran angular 24 mm a ras de césped, perspectiva agresiva", en: "24mm wide angle at grass level, aggressive perspective" },
  { es: "teleobjetivo 200 mm desde la tribuna, compresión del fondo", en: "200mm telephoto from the stand, compressed background" },
  { es: "85 mm a la altura del pecho, fondo con bokeh suave", en: "85mm at chest height, soft bokeh background" },
  { es: "35 mm documental, cámara en mano, ligero desenfoque de movimiento", en: "35mm documentary, handheld, slight motion blur" },
];
const LIGHTS = [
  { es: "reflectores de estadio de noche con bruma y contraluz", en: "night stadium floodlights with haze and backlight" },
  { es: "luz dorada del atardecer rasante con sombras largas", en: "low golden sunset light with long shadows" },
  { es: "luz dura de mediodía con contraste alto", en: "hard midday light, high contrast" },
  { es: "luz de tormenta, cielo plomizo y focos encendidos", en: "stormy light, leaden sky and floodlights on" },
];
const GRADES = [
  { es: "gradación cinematográfica teal y naranja", en: "teal and orange cinematic grade" },
  { es: "colores fríos y desaturados con el color del equipo como único acento saturado", en: "cool desaturated colours with the team colour as the only saturated accent" },
  { es: "contraste alto y cálido, negros profundos", en: "warm high contrast, deep blacks" },
];

function pick<T>(list: T[], seed: number, salt: number): T {
  return list[(seed >>> (salt * 3)) % list.length];
}

interface Look { shot: Shot; lens: (typeof LENSES)[number]; light: (typeof LIGHTS)[number]; grade: (typeof GRADES)[number] }

function lookFor(facts: StoryFacts, seed: number, offset = 0): Look {
  const shots = SHOTS[facts.context] ?? SHOTS.general;
  const light = facts.rain ? { es: "lluvia intensa bajo los reflectores, gotas iluminadas", en: "heavy rain under the floodlights, lit raindrops" }
    : facts.night ? (seed % 2 ? LIGHTS[0] : LIGHTS[3]) : pick(LIGHTS, seed, 2);
  return { shot: shots[(seed + offset) % shots.length], lens: pick(LENSES, seed, 1), light, grade: pick(GRADES, seed, 3) };
}

function contextLines(facts: StoryFacts): string[] {
  const out: string[] = [];
  if (facts.teams.length === 2) out.push(`Equipos: ${facts.teams[0].name} (camisetas ${facts.teams[0].kitEs}) contra ${facts.teams[1].name} (camisetas ${facts.teams[1].kitEs}).`);
  else if (facts.teams.length === 1) out.push(`Equipo: ${facts.teams[0].name}, camisetas ${facts.teams[0].kitEs}.`);
  if (facts.competition) out.push(`Competición: ${facts.competition.es}.`);
  if (facts.venue) out.push(`Lugar: ${facts.venue} (su arquitectura y su tribuna reconocibles).`);
  if (facts.score) out.push(`Resultado: ${facts.score}${facts.comeback ? ", con remontada" : ""}.`);
  if (facts.final) out.push("Es una final: máxima tensión y solemnidad.");
  if (facts.derby) out.push("Es un clásico: la grada dividida en los colores de los dos equipos.");
  if (facts.role) out.push(`Protagonista: ${facts.role.es} (sin rostro reconocible).`);
  return out;
}

function contextEn(facts: StoryFacts): string {
  const parts: string[] = [];
  if (facts.teams.length) parts.push(`players in ${facts.teams.map((t) => `${t.kitEn} kits`).join(" versus ")}, plain shirts without crests or sponsors`);
  if (facts.venue) parts.push(`set in ${facts.venue.replace(/^el estadio /, "").replace(/^La /, "")} stadium`);
  if (facts.competition) parts.push(`${facts.competition.en} atmosphere`);
  if (facts.derby) parts.push("stands split in both teams' colours");
  if (facts.final) parts.push("cup final tension");
  return parts.join(", ");
}

const SMALL_WORDS = new Set(["de", "del", "la", "el", "los", "las", "y", "en", "a", "al", "por", "con", "para", "su", "sus", "un", "una"]);

/** Headline -> at most 6 words for the image: the first clause, uppercase. */
export function overlayFromTitle(title: string): string {
  const clause = title.split(/[:;,—–(]|\s-\s/)[0].trim();
  const words = clause.split(/\s+/).filter(Boolean);
  let cut = words.slice(0, 6);
  while (cut.length > 2 && SMALL_WORDS.has(fold(cut[cut.length - 1]))) cut = cut.slice(0, -1);
  return cut.join(" ").replace(/[.!?¡¿"«»“”]/g, "").toUpperCase();
}

/** "escena | TEXTO" (the AI's brief for an image slot) -> its two halves. */
export function splitBrief(brief: string | undefined): { scene?: string; text?: string } {
  if (!brief?.trim()) return {};
  const [scene, text] = brief.split("|").map((part) => part.trim());
  return { scene: scene || undefined, text: text ? text.replace(/^["«“]|["»”]$/g, "") : undefined };
}

const FORMAT = {
  cover: { es: "Horizontal 3:2, 1536×1024 píxeles. El sujeto en el centro o el tercio derecho; el tercio inferior izquierdo más oscuro y limpio (ahí NEXUS pondrá el titular y los escudos). Que aguante recortes a 16:9 y 1:1.", ar: "3:2" },
  body: { es: "Horizontal 3:2, 1536×1024 píxeles, sujeto centrado con aire a los lados.", ar: "3:2" },
  reel: { es: "Vertical 9:16, 1024×1536 píxeles. El sujeto en la mitad superior; el centro y la parte baja más oscuros y calmados (ahí van textos y gráficos). Nada importante en el 15 % derecho ni en el 20 % inferior: ahí van los botones de TikTok, Instagram y YouTube.", ar: "9:16" },
} as const;

const RULES_ES = `REGLAS (obligatorias)
- Fotografía REAL, no ilustración, no 3D, no render, no estilo videojuego: grano fino de película, imperfecciones naturales, iluminación física coherente.
- SIN NINGÚN TEXTO: ni letras, ni números, ni marcadores, ni carteles, ni logos, ni escudos, ni patrocinadores, ni marcas de agua. NEXUS pondrá después el titular y los escudos oficiales encima.
- Camisetas lisas en los colores indicados, sin escudo, sin marcas, sin números ni nombres.
- Ninguna persona real reconocible: jugadores y entrenadores de espaldas, en silueta, a contraluz, desenfocados o con la cara fuera del encuadre.
- Un solo punto focal fuerte; nada de collage ni elementos amontonados.`;

export function buildImagePrompt(input: ImagePromptInput, model: ImageModel): ImagePrompt {
  const facts = storyFacts(input);
  const purpose = input.purpose ?? "cover";
  const brief = splitBrief(input.suggestion);
  const sceneHint = brief.scene ?? (purpose === "cover" ? input.coverScene : undefined);
  const seed = hash(`${input.title}|${purpose}`);
  const look = lookFor(facts, seed);
  const caption = "Imagen ilustrativa generada con IA";
  const overlay = (brief.text ?? input.overlay ?? overlayFromTitle(input.title)).toUpperCase().slice(0, 60);
  const alt = (sceneHint ? `${sceneHint.charAt(0).toUpperCase()}${sceneHint.slice(1)}`.replace(/\.$/, "") : look.shot.alt).slice(0, 125);
  const format = FORMAT[purpose];

  if (model === "midjourney") {
    const ctx = contextEn(facts);
    const scene = sceneHint ? `${sceneHint}, ${look.shot.en}` : look.shot.en;
    const prompt = `editorial sports photograph, ${scene}${ctx ? `, ${ctx}` : ""}, ${look.lens.en}, ${look.light.en}, ${look.grade.en}, real photo, fine film grain, natural imperfections, players seen from behind or silhouetted, no identifiable faces, clean dark negative space for a headline --ar ${format.ar} --style raw --stylize 200 --no text, letters, numbers, scoreboard, logos, crests, badges, sponsors, watermark, recognizable faces, illustration, 3d render, cgi`;
    return { scene: facts.context, prompt, alt, caption, overlay };
  }

  const ctx = contextLines(facts);
  const prompt = `Genera una fotografía ${purpose === "cover" ? "de PORTADA" : purpose === "reel" ? "de FONDO PARA UN REEL" : "para el CUERPO"} de esta noticia de fútbol de NEXUS (medio que compite con ESPN y The Athletic). Tiene que parecer una foto real tomada por un fotógrafo deportivo ese día, y solo poder pertenecer a ESTA noticia.

NOTICIA: ${input.title}${input.excerpt ? `\nCONTEXTO: ${input.excerpt}` : ""}
${ctx.length ? `\nDATOS QUE LA IMAGEN DEBE REFLEJAR\n${ctx.map((l) => `- ${l}`).join("\n")}\n` : ""}
ESCENA
- ${sceneHint ? `${sceneHint.charAt(0).toUpperCase()}${sceneHint.slice(1).replace(/\.$/, "")}.\n- Composición de apoyo: ${look.shot.es}.` : `${look.shot.es.charAt(0).toUpperCase()}${look.shot.es.slice(1)}.`}

CÁMARA Y LUZ
- ${look.lens.es[0].toUpperCase()}${look.lens.es.slice(1)}.
- ${look.light.es[0].toUpperCase()}${look.light.es.slice(1)}.
- ${look.grade.es[0].toUpperCase()}${look.grade.es.slice(1)}.

FORMATO
- ${format.es}

${RULES_ES}

ENTREGA
- Genera la imagen directamente, sin preguntas ni variantes previas.`;
  return { scene: facts.context, prompt, alt, caption, overlay };
}

// ── Reel backgrounds: one consistent series ────────────────────────────────

export interface ReelBackgroundScene { text: string; role: "gancho" | "texto" | "cierre" }

/**
 * One prompt that asks for a SERIES of 9:16 backgrounds (one per text scene of
 * the reel) sharing the same look, each showing what its scene says.
 */
export function buildReelBackgroundsPrompt(input: Omit<ImagePromptInput, "purpose" | "suggestion">, scenes: ReelBackgroundScene[], model: ImageModel): string {
  const facts = storyFacts(input);
  const seed = hash(`${input.title}|reel`);
  const base = lookFor(facts, seed);
  const ctx = contextLines(facts);
  const shots = SHOTS[facts.context] ?? SHOTS.general;
  const list = scenes.map((s, i) => {
    const shot = shots[(seed + i) % shots.length];
    return { n: i + 1, say: s.text, shot, role: s.role };
  });

  if (model === "midjourney") {
    const ctxEn = contextEn(facts);
    return list.map((s) => `/imagine prompt: editorial sports photograph, ${s.shot.en}${ctxEn ? `, ${ctxEn}` : ""}, ${base.lens.en}, ${base.light.en}, ${base.grade.en}, real photo, fine film grain, subject in the upper half, calm dark lower half, players from behind or silhouetted, no identifiable faces --ar 9:16 --style raw --stylize 200 --no text, letters, numbers, logos, crests, sponsors, watermark, recognizable faces, illustration, 3d render`).join("\n\n");
  }

  return `Vas a generar ${list.length} fotografías verticales para los fondos de un reel de NEXUS sobre esta noticia. Son una SERIE: el mismo fotógrafo, el mismo día, la misma luz y la misma gradación de color; cambia lo que muestra cada una.

NOTICIA: ${input.title}${input.excerpt ? `\nCONTEXTO: ${input.excerpt}` : ""}
${ctx.length ? `\nDATOS QUE LAS IMÁGENES DEBEN REFLEJAR\n${ctx.map((l) => `- ${l}`).join("\n")}\n` : ""}
ESTILO COMÚN A TODA LA SERIE
- ${base.lens.es[0].toUpperCase()}${base.lens.es.slice(1)}.
- ${base.light.es[0].toUpperCase()}${base.light.es.slice(1)}.
- ${base.grade.es[0].toUpperCase()}${base.grade.es.slice(1)}.
- ${FORMAT.reel.es}

LAS IMÁGENES (en este orden)
${list.map((s) => `${s.n}. ${s.role === "gancho" ? "(la primera, la que frena el scroll: la más impactante) " : s.role === "cierre" ? "(cierre: más abierta y calmada, deja aire para un llamado a comentar) " : ""}Lo que dice esa parte del reel: «${s.say}». Escena: ${s.shot.es}.`).join("\n")}

${RULES_ES}

ENTREGA
- Genera la imagen 1 ya. Después sigue con la 2, la 3… una por mensaje, sin preguntar ni ofrecer variantes, hasta completar las ${list.length}.`;
}
