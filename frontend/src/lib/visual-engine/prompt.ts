// The visuals section of the AI newsroom prompt, generated from the registry
// and the editorial grammar: a new kind (or a new story context) reaches
// ChatGPT without touching the prompt by hand.

import { listSpecs } from "./index";
import { CONTEXT_LABEL, GRAMMAR, NO_STATS_NOTE, type StoryContext } from "./intel";
import type { VisualKind } from "./core";

/** Stable 32-bit hash of the headline: same story, same recipe; the next story, another one. */
function seedOf(text: string): number {
  let h = 2166136261;
  for (const ch of text) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Story types that can honestly open with more than one visual (first = the classic). */
const OPENERS: Partial<Record<StoryContext, VisualKind[]>> = {
  final: ["itinerario", "historial", "estadio"],
  previa: ["racha", "historial", "probabilidad"],
  record: ["destacado", "progreso", "evolucion"],
  clasificacion: ["tabla", "progreso", "racha"],
  historica: ["comparativa", "radar", "evolucion"],
  lesion: ["destacado", "cronologia"],
  trayectoria: ["evolucion", "cronologia", "ficha"],
};

/** The narrative angle: two stories of the same type are told from different places. */
const ANGLES: Partial<Record<StoryContext, string[]>> = {
  cronica: ["el momento que decidió el partido", "la figura y sus números", "por qué ganó el que ganó (los datos que lo explican)", "lo que cambia en la tabla y lo que viene"],
  previa: ["lo que se juega cada uno", "el duelo individual que decide el partido", "la historia reciente entre los dos", "el momento de forma de cada equipo"],
  final: ["lo que hay en juego: título, estrella, historia", "el camino de cada finalista", "la sede y la logística de la serie", "los precedentes entre los dos"],
  fichaje: ["qué hueco tapa en la plantilla", "lo que dicen sus números", "su recorrido hasta aquí", "la operación: monto, años y competencia por él"],
  record: ["la cifra y a quién supera", "el camino hasta el récord", "lo que todavía puede romper"],
  clasificacion: ["la pelea por arriba", "la pelea por abajo", "los partidos que lo definen"],
  lesion: ["lo que pierde el equipo", "el calendario que se pierde", "quién lo reemplaza"],
};

/**
 * How THIS story opens and which visuals it asks for. Each story type opens
 * with its own visual (a crónica with the scoreboard, a fichaje with the
 * player card…), and the headline seeds the rest — the opener among the
 * honest alternatives, the order of the supporting visuals and the angle —
 * so two stories of the same type never come back as the same template.
 */
export function storyRecipe(context: StoryContext, seed = ""): string {
  const grammar = GRAMMAR[context];
  const h = seedOf(seed);
  const alts = OPENERS[context]?.filter((k) => grammar.some((g) => g.kind === k));
  const openerKind = seed && alts?.length ? alts[h % alts.length] : grammar[0].kind;
  const opener = grammar.find((g) => g.kind === openerKind) ?? grammar[0];
  const rest = grammar.filter((g) => g !== opener);
  // Stories with a full package follow its arc (a transfer story is ficha → price → timeline…): no shuffling.
  const r = seed && rest.length && !PACKAGES[context] ? (h >>> 3) % rest.length : 0;
  const rotated = [...rest.slice(r), ...rest.slice(0, r)];
  const angles = ANGLES[context];
  return [
    `ESTA NOTICIA PARECE: ${CONTEXT_LABEL[context].toUpperCase()} (si el material es de otro tipo, cuéntalo como ese tipo).`,
    ...(angles ? [`ÁNGULO DE ESTA PIEZA: ${angles[(h >>> 6) % angles.length]}. Que el titular, la entradilla y el reel cuenten ESO.`] : []),
    `- Abre con :::${opener.kind} justo después del primer párrafo — ${opener.why}`,
    ...rotated.slice(0, 3).map((g) => `- :::${g.kind} — ${g.why}`),
    ...(rotated.length > 3 ? [`- Si hay datos reales, también: ${rotated.slice(3).map((g) => `:::${g.kind}`).join(", ")}.`] : []),
    ...(NO_STATS_NOTE[context] ? [`- ${NO_STATS_NOTE[context]}`] : []),
  ].join("\n");
}

const ORDER = ["itinerario", "estadio", "clave", "destacado", "cifras", "marcador", "flujo", "xg", "probabilidad", "alineacion", "comparativa", "percentiles", "radar", "dispersion", "ficha", "progreso", "historial", "evolucion", "barras", "distribucion", "porcentaje", "racha", "tabla", "calendario", "cronologia", "campo", "trivia"];

/** Visuals any story can use when it has the data (on top of its own grammar). */
const UNIVERSAL: VisualKind[] = ["destacado", "cifras", "barras", "tabla", "ficha", "comparativa", "trivia"];

/**
 * What a reader of THIS kind of story needs, as an editor-in-chief would brief
 * it: the arc of the piece (each section answers the question the previous one
 * opens) and the exact facts to go and get, with where to get them.
 */
interface StoryPackage { arc: string[]; data: string[] }

const PACKAGES: Partial<Record<StoryContext, StoryPackage>> = {
  mercado: {
    arc: [
      "El golpe: quién lo quiere, quién lo informa y por qué AHORA (el contexto que lo dispara: una lesión, una venta, un entrenador nuevo). Si la noticia nace de lo que dijo un dirigente o un técnico, esa frase es el disparador, NO la historia: la historia es el jugador y la operación.",
      "Quién es: el jugador en números — su ficha técnica y su temporada (partidos, titularidades, goles, asistencias).",
      "El precio: su valor de mercado, lo que se negocia según quien lo informa, y qué tan caro es frente a operaciones comparables.",
      "La línea de tiempo: cómo nació y avanzó el rumor, paso a paso y con fecha.",
      "El encaje: qué hueco tapa, a quién le quitaría el puesto, qué cambia en el once.",
      "Lo que falta: quién decide, qué puede tumbarlo y la siguiente fecha clave (cierre de mercado, reunión, cláusula).",
    ],
    data: [
      "ficha técnica: edad, posición, pie, estatura, nacionalidad, club actual y contrato hasta (Transfermarkt, ESPN)",
      "temporada actual y la anterior: partidos, titularidades, minutos, goles, asistencias (ESPN, FBref, Sofascore)",
      "valor de mercado actual y su evolución (Transfermarkt), con fecha de actualización",
      "qué medio o periodista informó el interés, qué dijo exactamente y cuándo; si otros medios lo confirman o lo desmienten",
      "monto, años, salario o cláusula que se mencionan, cada uno con quién lo informa",
      "los fichajes más caros del club comprador o traspasos comparables recientes, con su monto",
      "el titular actual del puesto en el club comprador y sus números de la temporada",
    ],
  },
  fichaje: {
    arc: [
      "El anuncio: quién llega, desde dónde, por cuánto tiempo y por qué es un golpe para el club.",
      "Quién es: ficha técnica y temporada en números.",
      "La operación: monto y contrato oficiales, y cómo se compara con los fichajes del club.",
      "Su camino: los clubes y momentos que lo trajeron hasta aquí.",
      "El encaje: qué aporta frente al que se fue o al titular del puesto.",
      "Lo que viene: cuándo puede debutar y contra quién.",
    ],
    data: [
      "ficha técnica: edad, posición, pie, nacionalidad, club de origen, valor de mercado (Transfermarkt)",
      "números de sus últimas temporadas: partidos, titularidades, goles, asistencias (ESPN, FBref)",
      "monto, años de contrato y cláusula SOLO si el club los hizo oficiales",
      "los fichajes más caros de la historia del club con su monto",
      "su trayectoria: clubes y años",
      "fecha y rival de su posible debut",
    ],
  },
  final: {
    arc: [
      "Lo que está en juego: el título, la estrella, el ascenso, la historia de cada uno.",
      "Cuándo y dónde: ida y vuelta, estadios, horarios y transmisión.",
      "El camino de cada finalista hasta aquí.",
      "Los precedentes: cómo les ha ido en sus últimos duelos.",
      "La clave de la serie: el jugador o la ventaja que puede decidirla.",
    ],
    data: [
      "fecha y hora oficiales de la ida y de la vuelta (hora de Colombia) y el canal que transmite",
      "estadio de cada partido: ciudad, capacidad oficial, altitud, césped, año de inauguración",
      "los últimos 5 enfrentamientos entre los dos: fecha, marcador y torneo",
      "cómo llegó cada uno a la final: fase por fase con marcadores",
      "goleador de cada equipo en el torneo y sus goles; últimos 5 resultados de cada finalista",
    ],
  },
  cronica: {
    arc: [
      "El momento que lo decidió, contado como una escena (minuto, jugada, protagonista).",
      "Cómo se dio el partido: el plan de cada uno y el giro.",
      "La figura y sus números.",
      "Por qué ganó el que ganó: los datos que lo explican.",
      "Qué cambia en la tabla y qué viene.",
    ],
    data: [
      "marcador final, minuto y autor de cada gol, expulsiones y decisiones VAR",
      "estadísticas del partido: posesión, remates, remates al arco, córners, faltas (ESPN, Sofascore)",
      "la figura del partido y sus números; alineaciones oficiales",
      "cómo queda la tabla y el próximo partido de cada uno",
    ],
  },
  previa: {
    arc: [
      "Lo que se juega cada uno en este partido.",
      "Cómo llegan: su momento en resultados.",
      "Los precedentes entre los dos.",
      "El duelo que decide el partido: el jugador o la zona clave.",
      "Hora, estadio, dónde verlo y bajas confirmadas.",
    ],
    data: [
      "fecha, hora (Colombia), estadio y transmisión",
      "últimos 5 resultados de cada equipo y últimos 5 enfrentamientos directos",
      "posición y puntos de cada uno; goleador de cada uno",
      "bajas y regresos confirmados por los clubes; cuotas o probabilidades de un modelo con fuente",
    ],
  },
  record: {
    arc: ["La cifra y lo que significa.", "A quién supera y desde cuándo.", "El camino: temporada a temporada.", "Lo que todavía puede romper."],
    data: ["la cifra exacta y la fecha", "el récord anterior: quién lo tenía y desde cuándo", "su progresión por temporada", "el ranking histórico de esa estadística"],
  },
  clasificacion: {
    arc: ["Cómo quedó la pelea, en una frase con puntos.", "Quién depende de sí mismo y quién no.", "El momento de cada uno.", "Los partidos que lo definen."],
    data: ["tabla actualizada: posición, partidos jugados, puntos, diferencia de gol", "partidos que le quedan a los que pelean", "últimos 5 resultados de los implicados"],
  },
  lesion: {
    arc: ["Cuánto tiempo estará fuera y qué tiene, según el parte oficial.", "Lo que pierde el equipo: sus números.", "Los partidos que se pierde.", "Quién lo reemplaza y cómo cambia el equipo."],
    data: ["parte médico oficial: lesión y tiempo de baja", "partidos que se pierde con fecha y rival", "sus números esta temporada", "su historial de lesiones con fechas"],
  },
  polemica: {
    arc: ["La jugada, contada en presente.", "La secuencia exacta: qué pasó y qué se decidió.", "Qué dice el reglamento.", "Qué dijeron los protagonistas.", "Qué consecuencia tuvo."],
    data: ["minuto, jugada, decisión del árbitro y del VAR", "la Ley del Juego exacta que aplica", "declaraciones textuales con quién las dijo"],
  },
  trayectoria: {
    arc: ["El dato que resume su carrera.", "De dónde viene.", "Su evolución en números.", "Su momento más alto.", "Qué sigue."],
    data: ["clubes y años", "números por temporada (partidos, goles, asistencias)", "títulos con año", "valor de mercado actual"],
  },
  historica: {
    arc: ["La comparación en una frase con dato.", "En qué gana cada uno.", "El matiz que cambia la lectura."],
    data: ["los números de cada uno en la misma métrica y periodo (por partido)", "el ranking histórico de esa estadística"],
  },
};

export function visualPromptSection(source = "la fuente del material", context?: StoryContext, seed = ""): string {
  // With a known story type, the catalog only shows the visuals THIS story can use:
  // a long menu of formats it has no data for is what made the answers generic.
  const wanted = context ? new Set<VisualKind>([...GRAMMAR[context].map((g) => g.kind), ...UNIVERSAL]) : null;
  const specs = listSpecs().filter((sp) => !wanted || wanted.has(sp.kind)).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  const has = (k: VisualKind) => specs.some((sp) => sp.kind === k);
  const formats = specs.map((sp) => [
    `${sp.label.toUpperCase()} — ${sp.purpose}`,
    `:::${sp.kind}${sp.exampleTitle ? ` ${sp.exampleTitle}` : ""}`,
    ...sp.example.map((r) => r.join(" | ")),
    ":::",
    ...(sp.rule ? [`(${sp.rule})`] : []),
  ].join("\n")).join("\n\n");
  const grammar = (Object.keys(GRAMMAR) as StoryContext[]).filter((c) => c !== "general").map((c) =>
    `- ${CONTEXT_LABEL[c]}: ${GRAMMAR[c].map((g) => `:::${g.kind}`).join(", ")}${NO_STATS_NOTE[c] ? `. ${NO_STATS_NOTE[c]}` : ""}`).join("\n");
  const pack = context ? PACKAGES[context] : undefined;
  const intro = context
    ? [
      storyRecipe(context, seed),
      ...(pack ? [
        `ESTRUCTURA DE LA PIEZA (cada sección responde la pregunta que deja la anterior; cada una lleva su subtítulo con dato y su visual):\n${pack.arc.map((x, i) => `${i + 1}. ${x}`).join("\n")}`,
        `DATOS QUE DEBES CONSEGUIR (investiga ANTES de escribir, con búsqueda web, en el sitio oficial del club o la liga, Dimayor, ESPN, Sofascore, Transfermarkt o FBref; anota de dónde sale cada uno):\n${pack.data.map((x) => `- ${x}`).join("\n")}\nSin búsqueda web: trabaja solo con el material y haz MENOS visuales. Un visual sin datos reales no se hace.`,
      ] : []),
    ].join("\n\n")
    : `PRIMERO IDENTIFICA EL TIPO DE NOTICIA y usa su gramática visual (cada tipo se cuenta distinto):\n${grammar}`;
  const providers = [...new Set(["Opta", "Dimayor", source])].join(", ");
  const rules = [
    "- El primer visual es el de la receta de arriba. Como máximo UNO de :::clave, :::cifras y :::destacado por noticia: son resúmenes, no la historia.",
    "- No repitas el tipo de visual en una noticia. Alterna uno grande (alineación, historial, evolución, estadio) con uno compacto (racha, porcentaje, cifras).",
    "- Jugadores: quién es → :::ficha (con su club, edad y números de la temporada). Dos jugadores → :::comparativa «Jugador A vs Jugador B» que EMPIEZA con las filas «Club | club de A | club de B» y «Posición | … | …», y después las métricas: NEXUS la dibuja como dos fichas enfrentadas, cada una con su foto, su escudo y los colores de su club.",
    "- En :::comparativa A vs B, cada fila debe ser una métrica o un atributo real con sus dos valores correspondientes. PROHIBIDO usar filas como «Partido anterior | A | B» o repetir los nombres de los equipos en las columnas de valores. Para enfrentamientos previos usa :::historial con fecha, marcador y competición; para un resultado concreto usa :::marcador. No rellenes con los nombres de los equipos.",
    "- Solo datos reales y confirmados. Si faltan datos, MENOS visuales: nunca cifras inventadas, aproximadas o de relleno. Una celda sin dato se deja vacía.",
    ...(has("itinerario") ? ["- Fechas en :::itinerario: formato AAAA-MM-DD HH:MM en hora de Colombia."] : []),
    ...(has("campo") ? ["- :::campo SOLO con coordenadas reales de un proveedor de datos de eventos; si no las tienes, no lo uses."] : []),
    ...(has("xg") || has("percentiles") || !context ? ["- :::xg y :::percentiles SOLO con valores de un proveedor (Opta, StatsBomb, FBref, FotMob…): se copian, nunca se estiman. NEXUS calcula los acumulados, la diferencia goles−xG, la correlación y las medianas."] : []),
    ...(has("probabilidad") ? ["- :::probabilidad acepta porcentajes de un modelo o cuotas decimales de una casa (NEXUS quita el margen); nunca es una recomendación de apuesta."] : []),
    "- Los números van en la columna de valor (puedes añadir %, M, €). De 2 a 8 filas por visual. En :::racha usa G, E, P.",
    "- Cierra con un :::trivia si hay un dato curioso que el lector pueda adivinar (la respuesta está en la noticia).",
    "- Nada de texto dentro de los ::: fuera de las filas y la línea de procedencia.",
  ];
  return `VISUALES NATIVOS (el corazón de NEXUS: de 3 a 6 por noticia, según los datos reales)
Se dibujan en la página como gráficos nativos e interactivos. Ponlos entre párrafos, justo después del párrafo que cuentan.

${intro}

FORMATOS EXACTOS de los visuales que puede usar esta noticia (los valores de ejemplo son marcadores: nunca los copies):

${formats}

PROCEDENCIA (obligatoria en todo visual con números): la última línea antes del ::: de cierre dice de dónde salen los datos:
Oficial: club, liga o federación que lo confirmó
Fuente: medio u organismo al que se atribuye (${providers})
Cálculo: con qué datos lo calculaste (promedios, porcentajes, diferencias)

Reglas de los visuales:
${rules.join("\n")}`;
}

/** The arc and the facts to get for a story type (null for types without a package). */
export function storyPackage(context: StoryContext): { arc: string[]; data: string[] } | null {
  return PACKAGES[context] ?? null;
}
