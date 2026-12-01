// Editorial intelligence: what kind of story this is and which visuals it
// needs. Rules, not guesses:
// - The story context comes from the article's own words (title weighs most).
// - Each context has its own visual grammar: a transfer is not told like a
//   match report, a referee controversy gets a sequence, not stats.
// - A suggestion is "listo" only when its rows were extracted from the
//   article text (and the editor reviews them); otherwise it asks for data.
//   Nothing is ever filled with invented numbers.

import { fold, type VisualKind } from "./core";

export type StoryContext =
  | "final" | "cronica" | "previa" | "record" | "historica" | "fichaje" | "mercado" | "lesion"
  | "polemica" | "clasificacion" | "tactica" | "trayectoria" | "declaraciones" | "general";

export const CONTEXT_LABEL: Record<StoryContext, string> = {
  final: "Final", cronica: "Crónica de partido", previa: "Previa", record: "Récord individual", historica: "Comparación histórica",
  fichaje: "Fichaje", mercado: "Mercado de fichajes", lesion: "Lesión", polemica: "Polémica arbitral",
  clasificacion: "Clasificación", tactica: "Análisis táctico", trayectoria: "Trayectoria", declaraciones: "Declaraciones",
  general: "Noticia",
};

// Order = priority on ties (the more specific first).
const SIGNALS: [StoryContext, RegExp][] = [
  // A final is its own story: itinerary, venue, last duels, the road there.
  ["final", /\b(gran final|la final|final de(?:l| la)|finalistas?|ida de la final|vuelta de la final|final de ida|final de vuelta|titulo en juego|definen el titulo|por el titulo|ascenso|duelo por la estrella)\b/g],
  ["lesion", /\b(lesion\w*|parte medico|rotura|ligamento|desgarro|baja por|quirofano|operad\w*|molestias?)\b/g],
  ["polemica", /\b(polemic\w*|var|arbitr\w*|juez|penal(?:ti)? (?:no pitado|dudoso|polemico)|fuera de lugar|denuncia\w*|sancion\w*|escandalo)\b/g],
  ["mercado", /\b(rumor\w*|interes\w* (?:en|por)|sondea\w*|negocia\w*|pretend\w*|candidato|en la orbita|mercado de fichajes|podria (?:llegar|fichar|salir)|clausula|posible (?:fichaje|llegada|regreso|incorporacion|refuerzo|salida|traspaso)|posibilidad de (?:incorporar|fichar|traer)|incorporar(?:lo|le)?|conversaciones|acercamientos?|lo quiere|en carpeta)\b/g],
  ["fichaje", /\b(fichaje|fich(?:a|o|ado)|oficial|firma\w*|nuevo jugador|llega a|refuerzo|traspaso|renov\w*|contrato|cedido|cesion|presentad\w*)\b/g],
  ["record", /\b(record\w*|historic\w*|hito|maximo goleador|primer jugador|nunca antes|iguala a|supera a|marca personal|centenar)\b/g],
  ["trayectoria", /\b(trayectoria|carrera|se retira|retiro|despedida|homenaje|quien es|perfil de|biografia)\b/g],
  ["declaraciones", /\b(declar\w*|dijo|afirmo|aseguro|confeso|rueda de prensa|entrevista|hablo|respondio|advirtio)\b|[«“"]/g],
  ["previa", /\b(previa|donde ver|a que hora|horario|alineacion(?:es)? probable|como ver|se enfrenta\w*|recibe a|visita a|duelo ante|jornada de hoy|buscara)\b/g],
  ["cronica", /\b(gano|vencio|golea\w*|goleo|derrota\w*|empato|empate|remonto|remontada|triunfo|victoria|cayo|vence|gana|pierde)\b|\b\d{1,2}\s*[-–]\s*\d{1,2}\b/g],
  ["clasificacion", /\b(clasificacion|tabla|posiciones|lider\w*|descenso|cuadrangular\w*|puestos?|zona de|playoffs?)\b/g],
  ["tactica", /\b(tactic\w*|como juega|sistema|esquema|presion|4-3-3|4-4-2|3-5-2|radiografia|analisis|claves del juego|transiciones)\b/g],
  ["historica", /\b(generacion\w*|epoca|a la misma edad|leyenda\w*|comparad\w* con|mejor que|historia del)\b/g],
];

export interface StoryRead {
  context: StoryContext;
  label: string;
  confidence: "alta" | "media" | "baja";
  /** Words that decided it (for the editor). */
  signals: string[];
  /** Runner-up contexts with any signal. */
  alternatives: StoryContext[];
}

export interface StoryText {
  title: string;
  excerpt: string;
  paragraphs: string[];
}

export function readStory(text: StoryText): StoryRead {
  const parts: [string, number][] = [[fold(text.title), 3], [fold(text.excerpt), 2], [fold(text.paragraphs.slice(0, 4).join(" ")), 1]];
  const scored = SIGNALS.map(([context, re], order) => {
    let score = 0;
    const signals = new Set<string>();
    for (const [part, weight] of parts) {
      const hits = part.match(re) ?? [];
      score += hits.length * weight;
      hits.slice(0, 3).forEach((h) => signals.add(h.trim()));
    }
    return { context, score, order, signals: [...signals].slice(0, 4) };
  }).filter((s) => s.score > 0).sort((a, b) => b.score - a.score || a.order - b.order);
  // A closed transfer that also mentions "cláusula" is still a fichaje; speculation words only win when they lead.
  let top = scored[0];
  // Words about a transfer beat the form of the story: a director "talking" about a possible
  // signing is transfer news (the player, his numbers, his price), not a quotes piece.
  if (top?.context === "declaraciones") {
    const transfer = scored.find((x) => x.context === "mercado" || x.context === "fichaje");
    const closed = /\b(oficial|firmo|presentad\w*)\b/.test(parts.map(([p]) => p).join(" "));
    const rumor = scored.some((x) => x.context === "mercado");
    if (transfer) top = transfer.context === "fichaje" && closed && !rumor ? transfer : { ...transfer, context: "mercado" };
  }
  if (!top) return { context: "general", label: CONTEXT_LABEL.general, confidence: "baja", signals: [], alternatives: [] };
  const second = scored.find((x) => x.context !== top!.context)?.score ?? 0;
  const confidence = top.score >= 3 && top.score >= second * 2 ? "alta" : top.score >= 2 ? "media" : "baja";
  return { context: top.context, label: CONTEXT_LABEL[top.context], confidence, signals: top.signals, alternatives: scored.filter((s) => s.context !== top!.context).slice(0, 3).map((s) => s.context) };
}

/** The visual grammar of each context: best first, with the reason it earns its place. */
export const GRAMMAR: Record<StoryContext, { kind: VisualKind; why: string }[]> = {
  final: [
    { kind: "itinerario", why: "Cuándo y dónde: ida y vuelta con reloj, fecha, estadio, transmisión y cuenta regresiva." },
    { kind: "estadio", why: "La sede recreada: capacidad, ciudad, altitud y la ocupación esperada." },
    { kind: "historial", why: "Los últimos duelos entre los dos finalistas." },
    { kind: "cronologia", why: "El camino de cada uno hasta la final, fase por fase." },
    { kind: "racha", why: "Cómo llega cada finalista." },
    { kind: "probabilidad", why: "Quién es favorito según un modelo o las cuotas (sin margen)." },
    { kind: "comparativa", why: "Los dos finalistas en números del torneo." },
    { kind: "alineacion", why: "Los onces probables (solo si son oficiales)." },
  ],
  cronica: [
    { kind: "marcador", why: "El resultado y quién lo decidió, de un vistazo." },
    { kind: "flujo", why: "Cómo se movió el partido: goles, expulsiones y VAR en su minuto." },
    { kind: "xg", why: "Quién generó más peligro remate a remate y si el resultado fue justo (con xG de proveedor)." },
    { kind: "alineacion", why: "Los dos onces y su dibujo, sobre el campo." },
    { kind: "comparativa", why: "Las estadísticas del partido equipo contra equipo." },
    { kind: "porcentaje", why: "Posesión y precisión explican el dominio." },
    { kind: "campo", why: "Dónde remató cada equipo (solo con coordenadas de un proveedor)." },
  ],
  previa: [
    { kind: "racha", why: "Cómo llega cada equipo." },
    { kind: "historial", why: "Los precedentes: quién gana más este duelo." },
    { kind: "probabilidad", why: "Quién es favorito según un modelo o las cuotas (sin margen)." },
    { kind: "calendario", why: "Lo que viene después para cada uno." },
    { kind: "alineacion", why: "El once probable (solo si es oficial o lo publica el club)." },
    { kind: "comparativa", why: "El duelo en números de la temporada." },
    { kind: "tabla", why: "Lo que hay en juego en la clasificación." },
    { kind: "clave", why: "Hora, lugar y lo que necesita cada uno." },
  ],
  record: [
    { kind: "destacado", why: "La cifra del récord, en grande." },
    { kind: "progreso", why: "Cuánto le falta (o por cuánto lo supera)." },
    { kind: "evolucion", why: "Cómo llegó hasta ahí temporada a temporada." },
    { kind: "barras", why: "Dónde queda frente a los demás del ranking histórico." },
    { kind: "cronologia", why: "Los hitos que llevaron al récord." },
  ],
  historica: [
    { kind: "comparativa", why: "Las dos figuras, métrica por métrica (con valores por partido)." },
    { kind: "radar", why: "Sus perfiles superpuestos en percentiles." },
    { kind: "dispersion", why: "Dónde quedan los dos frente a todo el grupo en dos métricas." },
    { kind: "evolucion", why: "Sus curvas a la misma edad o en las mismas temporadas." },
    { kind: "barras", why: "El ranking histórico de la estadística." },
  ],
  fichaje: [
    { kind: "ficha", why: "Su ficha técnica: posición, edad, nacionalidad, club de origen, valor de mercado, contrato y números de la temporada." },
    { kind: "destacado", why: "La cifra de la operación (monto o años de contrato), si es oficial." },
    { kind: "evolucion", why: "Su rendimiento temporada a temporada: goles, asistencias o minutos." },
    { kind: "comparativa", why: "Frente al jugador al que reemplaza o al titular actual del puesto." },
    { kind: "cronologia", why: "Su recorrido: clubes y años hasta este fichaje." },
    { kind: "barras", why: "Dónde queda entre los fichajes más caros del club o de la liga." },
    { kind: "percentiles", why: "En qué es élite frente a los de su posición (con proveedor)." },
    { kind: "radar", why: "Su perfil de juego en percentiles (con proveedor)." },
  ],
  mercado: [
    { kind: "ficha", why: "Quién es el jugador del rumor: ficha técnica con posición, edad, club, contrato hasta, valor de mercado, partidos, titularidades, goles y asistencias." },
    { kind: "cronologia", why: "La línea de tiempo del rumor: quién informó qué y cuándo, del primer interés al último paso." },
    { kind: "destacado", why: "El precio: valor de mercado (Transfermarkt) o el monto que se negocia, atribuido a quien lo informa." },
    { kind: "evolucion", why: "Por qué lo quieren: su rendimiento por temporada." },
    { kind: "comparativa", why: "Qué le aportaría al equipo: frente al titular actual del puesto o frente a la otra opción del mercado." },
    { kind: "barras", why: "Traspasos comparables o los fichajes más caros del club, para medir el precio." },
    { kind: "clave", why: "Qué falta para que se cierre y quién decide." },
  ],
  lesion: [
    { kind: "destacado", why: "El tiempo de baja estimado por el club." },
    { kind: "cronologia", why: "Historial de lesiones y fecha probable de regreso." },
    { kind: "cifras", why: "Lo que pierde el equipo: sus números esta temporada." },
  ],
  polemica: [
    { kind: "cronologia", why: "La secuencia exacta de la jugada y las decisiones." },
    { kind: "clave", why: "Qué dice el reglamento y qué dijeron las partes." },
    { kind: "flujo", why: "En qué momento del partido pesó la decisión." },
  ],
  clasificacion: [
    { kind: "tabla", why: "La tabla, ordenable por el lector." },
    { kind: "progreso", why: "Los puntos que faltan para el objetivo (título, descenso)." },
    { kind: "calendario", why: "Los partidos que quedan a los que pelean." },
    { kind: "racha", why: "La forma reciente de los implicados." },
    { kind: "barras", why: "La distancia en puntos entre los que pelean." },
    { kind: "distribucion", why: "De dónde salen los puntos (local / visitante)." },
  ],
  tactica: [
    { kind: "campo", why: "Dónde ocurren las acciones (solo con coordenadas reales)." },
    { kind: "xg", why: "Qué tan buenas fueron las ocasiones de cada uno, no solo cuántas." },
    { kind: "dispersion", why: "El rendimiento del grupo cruzando dos métricas." },
    { kind: "alineacion", why: "El dibujo de cada equipo, jugador por jugador." },
    { kind: "radar", why: "El perfil de los protagonistas." },
    { kind: "distribucion", why: "Cómo se reparten los ataques o los goles." },
    { kind: "porcentaje", why: "Posesión, presión y precisión." },
    { kind: "comparativa", why: "El contraste entre los dos planteamientos." },
  ],
  trayectoria: [
    { kind: "cronologia", why: "Los hitos de su carrera." },
    { kind: "ficha", why: "Su ficha: quién es hoy." },
    { kind: "evolucion", why: "Su rendimiento a lo largo de los años." },
    { kind: "cifras", why: "Su carrera en cuatro números." },
  ],
  declaraciones: [
    { kind: "clave", why: "Las frases que importan, con quién y dónde las dijo." },
    { kind: "cronologia", why: "El contexto que provocó las declaraciones." },
  ],
  general: [
    { kind: "clave", why: "Lo esencial para entender la noticia." },
    { kind: "cifras", why: "Los números que la sostienen." },
    { kind: "trivia", why: "Una pregunta para que el lector ponga a prueba lo que leyó." },
  ],
};

/** Contexts that must not be dressed up with stat graphics. */
export const NO_STATS_NOTE: Partial<Record<StoryContext, string>> = {
  polemica: "Una polémica se cuenta con la secuencia y el reglamento: no fuerces gráficos estadísticos.",
  declaraciones: "Unas declaraciones no necesitan gráficos de datos: las citas textuales mandan.",
  mercado: "Los números del jugador (partidos, titularidades, goles, valor de mercado) son datos: úsalos con su fuente. Lo que se negocia (monto, años, cláusula, salario) va atribuido al medio que lo informa, nunca como hecho.",
};

// ── Extraction: rows taken verbatim from the article ───────────────────────

export interface Extracted { kind: VisualKind; title: string; rows: string[][]; paragraph: number }

const NAME = "[A-ZÁÉÍÓÚÑ][\\p{L}.'’]+(?:\\s(?:de\\s|del\\s)?[A-ZÁÉÍÓÚÑ][\\p{L}.'’]+){0,3}";
const SCORE = new RegExp(`(${NAME})\\s+(\\d{1,2})\\s*[-–]\\s*(\\d{1,2})\\s+(?:ante\\s|frente\\sa\\s|contra\\s|sobre\\s|a\\s)?(?:el\\s|la\\s)?(${NAME})`, "u");
const GOAL = new RegExp(`(?:[Gg]ol de|anotó|marcó|[Tt]anto de)\\s+(${NAME})[^.]{0,50}?(?:minuto|\\()\\s*(\\d{1,3}(?:\\+\\d{1,2})?)`, "gu"); // no "i": names must be capitalised
const DATE = /\b((?:\d{1,2} de (?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)(?: de (?:19|20)\d{2})?)|(?:en|desde|hasta) (?:19|20)\d{2})\b/i;
const STAT = /(\d+(?:[.,]\d+)?)\s+(goles|asistencias|partidos|puntos|títulos|titulos|minutos|victorias|derrotas|empates|temporadas|remates|atajadas|vallas invictas|tarjetas|millones de (?:euros|dólares|dolares))((?:\s+[\p{L}]+){0,4})/giu;
const PERCENT = /(\d{1,3}(?:[.,]\d)?)\s?%\s+(?:de\s+)?((?:la\s|el\s)?[\p{L}]+(?:\s[\p{L}]+){0,3})/giu;

function sentences(text: string): string[] {
  return text.replace(/\s+/g, " ").match(/[^.!?]+[.!?]+(?=\s|$)|[^.!?]+$/g)?.map((s) => s.trim()).filter((s) => s.length > 12) ?? [];
}
function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).replace(/\s+\S*$/, "")}…` : t;
}

export function extractFromText(paragraphs: string[]): Extracted[] {
  const out: Extracted[] = [];
  // Scoreboard: "Barcelona 3-1 Real Madrid" + goal scorers with minutes.
  for (let p = 0; p < paragraphs.length; p += 1) {
    const m = paragraphs[p].match(SCORE);
    if (!m) continue;
    const events: string[][] = [];
    for (const para of paragraphs) for (const g of para.matchAll(GOAL)) events.push([`${g[2]}'`, `Gol de ${g[1]}`]);
    const [a, b] = [bare(m[1]), bare(m[4])];
    out.push({ kind: "marcador", title: `${a} vs ${b}`, rows: [[a, m[2]], [b, m[3]], ...dedupe(events).slice(0, 6)], paragraph: p });
    break;
  }
  // Numbers with their unit.
  const stats: string[][] = [];
  let statPara = -1;
  paragraphs.forEach((para, p) => {
    for (const s of para.matchAll(STAT)) {
      if (stats.length >= 4) break;
      if (statPara < 0) statPara = p;
      stats.push([s[1], trimTail(`${s[2]}${s[3] ?? ""}`)]);
    }
  });
  if (stats.length >= 2) out.push({ kind: "cifras", title: "En cifras", rows: dedupe(stats), paragraph: statPara });
  if (stats.length >= 1) out.push({ kind: "destacado", title: "", rows: [stats[0]], paragraph: statPara });
  // Percentages.
  const pcts: string[][] = [];
  let pctPara = -1;
  paragraphs.forEach((para, p) => {
    for (const s of para.matchAll(PERCENT)) { if (pctPara < 0) pctPara = p; pcts.push([clip(s[2], 28), `${s[1]}%`]); }
  });
  if (pcts.length) out.push({ kind: "porcentaje", title: "En porcentaje", rows: dedupe(pcts).slice(0, 4), paragraph: pctPara });
  // Dated sentences -> timeline (3+ dates).
  const dated: string[][] = [];
  let datePara = -1;
  paragraphs.forEach((para, p) => {
    for (const s of sentences(para)) {
      const d = s.match(DATE);
      if (d) { if (datePara < 0) datePara = p; dated.push([d[1].replace(/^(en|desde|hasta)\s/i, ""), clip(s.replace(d[0], "").replace(/^[\s,]+/, ""), 110)]); }
    }
  });
  if (dated.length >= 3) out.push({ kind: "cronologia", title: "Cronología", rows: dated.slice(0, 6), paragraph: datePara });
  // Key points: the lead sentence of the first paragraphs.
  const keys = paragraphs.slice(0, 4).map((p) => sentences(p)[0]).filter(Boolean).slice(0, 3).map((s) => [clip(s, 140)]);
  if (keys.length >= 3) out.push({ kind: "clave", title: "Lo que debes saber", rows: keys, paragraph: 0 });
  return out;
}

/** "El Barcelona" -> "Barcelona" (a sentence-initial article is not part of the name). */
function bare(name: string): string {
  return name.replace(/^(el|la|los|las)\s+/i, "").trim();
}

const TAIL = new Set(["y", "e", "o", "en", "de", "del", "con", "a", "al", "la", "el", "los", "las", "por", "para", "que", "su", "sus", "un", "una"]);
function trimTail(text: string): string {
  const words = text.trim().split(/\s+/);
  while (words.length > 1 && TAIL.has(fold(words[words.length - 1]))) words.pop();
  return words.join(" ");
}

function dedupe(rows: string[][]): string[][] {
  const seen = new Set<string>();
  return rows.filter((r) => { const k = fold(r.join("|")); if (seen.has(k)) return false; seen.add(k); return true; });
}

export interface Suggestion {
  kind: VisualKind;
  why: string;
  /** listo: rows come from the text (review them); datos: the editor must provide data; ya: the article already has one. */
  status: "listo" | "datos" | "ya";
  prefill?: Extracted;
}

export function suggestVisuals(text: StoryText, present: VisualKind[], context?: StoryContext): { read: StoryRead; suggestions: Suggestion[]; note: string | null } {
  const read = readStory(text);
  const ctx = context ?? read.context;
  const extracted = extractFromText(text.paragraphs);
  const have = new Set(present);
  const suggestions = GRAMMAR[ctx].map(({ kind, why }): Suggestion => {
    if (have.has(kind)) return { kind, why, status: "ya" };
    const prefill = extracted.find((e) => e.kind === kind);
    return prefill ? { kind, why, status: "listo", prefill } : { kind, why, status: "datos" };
  });
  return { read: { ...read, context: ctx, label: CONTEXT_LABEL[ctx] }, suggestions, note: NO_STATS_NOTE[ctx] ?? null };
}
