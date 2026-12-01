// The reel prompt: a brief written the way the head of vertical video of a
// top sports outlet briefs a scriptwriter. One job — a 65–85 s reel that
// keeps people watching — with the story's own arc, the exact charts NEXUS
// can animate (by number), and the voice it will be read with.
//
// The answer is pasted back into the Reel Studio (parseReelScript).

import { readStory, CONTEXT_LABEL } from "@/lib/visual-engine/intel";
import { storyPackage } from "@/lib/visual-engine/prompt";
import { visualFromSource } from "@/lib/visual-engine";
import { chartLabel, describeChart } from "./reelStory";

export interface ReelPromptInput {
  title: string;
  excerpt: string;
  paragraphs: string[];
  /** The article's charts, in article order (GRÁFICO n refers to these). */
  charts: string[];
  tags?: string[];
  today: string;
  /** Who the reel is about (player of a transfer, the two teams of a match…). */
  protagonist?: string | null;
}

/** What the viewer must know when the reel ends, by story type. */
const PROMISE: Record<string, string> = {
  mercado: "quién es el jugador, por qué lo quieren AHORA, cuánto rinde (números de la temporada), cuánto vale, qué tan real es que llegue y qué falta para cerrarlo",
  fichaje: "quién llega, qué trae en números, cuánto costó y por cuánto tiempo (solo si es oficial), qué cambia en el equipo y cuándo debuta",
  final: "qué se juega, cuándo y dónde son la ida y la vuelta, cómo llegó cada uno, cómo les fue en los últimos duelos y cuál es la clave",
  cronica: "el momento que decidió el partido, quién fue la figura y con qué números, por qué ganó el que ganó y qué cambia en la tabla",
  previa: "qué se juega cada uno, cómo llegan, los precedentes, el duelo clave y a qué hora y dónde verlo",
  lesion: "cuánto tiempo estará fuera, qué tiene, qué pierde el equipo en números y qué partidos se pierde",
  record: "la cifra, a quién supera y desde cuándo, cómo llegó hasta ahí y qué puede romper después",
  clasificacion: "cómo quedó la pelea con puntos, quién depende de sí mismo y qué partidos lo definen",
  polemica: "qué pasó exactamente, qué dice el reglamento, qué dijeron los protagonistas y qué consecuencia tuvo",
  trayectoria: "el dato que resume su carrera, de dónde viene, su mejor momento en números y qué sigue",
  declaraciones: "la frase más fuerte (textual), por qué la dijo, a quién responde y qué cambia",
};

/** Hook formulas that work in sports vertical video, written for THIS kind of story. */
const HOOKS: Record<string, string[]> = {
  mercado: ["el dato que trae el jugador: «9 goles y 7 asistencias: eso trae [jugador] si llega»", "la pregunta con apuesta: «¿Le alcanza a [club] para traer a [jugador]?»", "el contraste: «[club actual] no lo suelta, [club] lo quiere»"],
  fichaje: ["la cifra: «Ocho millones por el goleador del torneo»", "el golpe: «[club] se queda con el [posición] que quería medio país»"],
  final: ["lo que se juega: «Noventa minutos para la novena estrella»", "el dato de la serie: «No pierde de local hace 14 partidos y ahora juega la final»"],
  cronica: ["el momento: «Minuto 88: el gol que cambió la tabla»", "el dato: «Tres remates al arco y tres goles»"],
  previa: ["lo que está en juego con número: «Si gana, es líder a falta de dos fechas»", "la racha: «Nueve partidos sin perder contra un rival que no gana de visitante»"],
  default: ["el dato sorpresa con nombre propio", "la pregunta con apuesta, concreta, con un nombre", "el contraste entre dos hechos de la noticia"],
};

export function buildReelPrompt(input: ReelPromptInput): string {
  const read = readStory({ title: input.title, excerpt: input.excerpt, paragraphs: input.paragraphs });
  const ctx = read.context;
  const pack = storyPackage(ctx);
  const charts = input.charts
    .map((source, i) => ({ n: i + 1, v: visualFromSource(source), source }))
    .filter((c) => c.v)
    .map((c) => `${c.n}. ${chartLabel(c.source)} — muestra: ${describeChart(c.source).slice(0, 220)}`);
  const hooks = HOOKS[ctx] ?? HOOKS.default;
  const body = input.paragraphs.join("\n\n").slice(0, 6500);

  return `Eres el jefe de video vertical de NEXUS, un medio deportivo que compite con ESPN, Bleacher Report y 433. Tus guiones superan el millón de reproducciones porque la gente se queda hasta el final: cada segundo trae algo nuevo. Hoy es ${input.today}.

TAREA
Escribe el guion de UN reel vertical de 65 a 85 segundos sobre la noticia de abajo. Un narrador con voz IA (acento caribeño, periodista deportivo) lee EXACTAMENTE lo que escribas, y cada línea aparece como subtítulo grande en pantalla. TikTok solo paga videos de más de 1 minuto; Facebook acepta hasta 90 segundos.

LA HISTORIA
- Tipo de noticia: ${CONTEXT_LABEL[ctx]}.${input.protagonist ? `\n- Protagonista: ${input.protagonist}.` : ""}
- Al terminar el reel, el espectador debe saber: ${PROMISE[ctx] ?? "qué pasó, por qué importa, el dato que nadie más da y qué viene"}.${pack ? `\n- Arco de la historia (en este orden, cada punto en una o dos diapositivas):\n${pack.arc.map((a, i) => `  ${i + 1}. ${a}`).join("\n")}` : ""}

PRIMERO PIENSA (no lo escribas en la respuesta)
1. ¿Cuál es el dato o la tensión más fuerte? Ese es el gancho.
2. ¿Qué pregunta deja abierta el gancho? El reel la responde en las últimas diapositivas: así la gente se queda.
3. ¿Cuáles son los 5 a 7 datos concretos (números, fechas, nombres, montos) que mejor cuentan la historia? Cada uno será una diapositiva.${pack ? `\n4. Si tienes búsqueda web, confirma y completa estos datos en fuentes oficiales o de referencia (ESPN, Transfermarkt, Sofascore, Dimayor, el club): ${pack.data.slice(0, 5).join("; ")}.` : ""}

EL GANCHO (diapositiva 1: decide si la gente se queda)
- Máximo 10 palabras. Se entiende sin contexto. Lleva un nombre propio y un dato o una tensión.
- Fórmulas que funcionan (los corchetes son marcadores: usa los nombres y datos reales de ESTA noticia): ${hooks.join(" / ")}.
- PROHIBIDO abrir con: una cita de un dirigente, «hola», el nombre del medio, «atención», «última hora», «no vas a creer», o el mismo titular de la nota.

RITMO Y VOZ (el narrador lee exacto lo que escribas, y hace las pausas que marques)
- De 9 a 11 diapositivas. Frases de 8 a 16 palabras; máximo dos frases por diapositiva.
- Puntuación = respiración: coma donde el narrador toma aire, punto donde cierra la idea, signos de pregunta para que la voz suba, signos de exclamación solo una vez en todo el reel.
- Números como se escriben (9 goles, 2028, 3-1, 45', 8 millones de dólares). El nombre completo la primera vez; después el apellido.
- Tono: periodista deportivo costeño de élite contándoselo a un amigo: cercano, seguro, con ritmo, verbos de acción. Sin muletillas («bueno», «pues», «básicamente»).
- Cada diapositiva trae UN dato nuevo y concreto. Nada se repite, ni con el gancho ni entre diapositivas. No empieces dos diapositivas con la misma palabra.
- Una salvedad («no está confirmado», «según tal medio») se dice UNA sola vez, en su lugar.
- Entre la diapositiva 4 y la 6, un re-enganche: un giro que renueva la atención («pero hay un problema:», «y aquí está la clave:»), seguido del dato que lo justifica.
- PROHIBIDO: «¿Tú qué opinas?», «no te lo pierdas», «increíble», «impresionante», «te contamos», «en este video», «sin duda», «histórico» o «épico» sin un dato al lado.

GRÁFICOS QUE NEXUS ANIMA EN PANTALLA (úsalos por su número)
${charts.length ? charts.join("\n") : "(Esta noticia no tiene gráficos: el reel va con texto y fotos. No escribas líneas GRÁFICO.)"}
${charts.length ? `- Usa ${Math.min(3, charts.length)} ${charts.length === 1 ? "gráfico" : "gráficos"} como máximo, nunca dos seguidos, nunca de primero.
- Formato: «número: GRÁFICO k: lo que dice el narrador mientras se ve» — la frase dice QUÉ SIGNIFICA el dato principal de ese gráfico, con su número (máximo 20 palabras). Nunca lee la tabla entera.` : ""}

CIERRE
- Penúltima diapositiva: qué viene (la fecha, el próximo paso, la decisión pendiente), con dato.
- Última: una pregunta concreta sobre ESTA historia con dos opciones, A o B, para que comenten.

FORMATO DE RESPUESTA (exacto, dentro de un bloque de código \`\`\`text, sin nada antes ni después)
1: gancho
2: …
…
Pie: texto del post (máximo 150 caracteres, distinto al gancho, con el dato más fuerte)
Hashtags: 4 a 6 (equipos, jugador, competición), separados por espacios

ANTES DE RESPONDER, REVISA: gancho de 10 palabras o menos con dato o tensión; de 9 a 11 líneas; cada línea con un dato nuevo y concreto; ninguna frase repetida; ninguna cifra inventada (si no la confirmaste, no va); cada «GRÁFICO k» existe en la lista; la última línea es una pregunta A o B.

NOTICIA
# ${input.title}
${input.excerpt ? `${input.excerpt}\n` : ""}
${body}
${input.tags?.length ? `\nEtiquetas: ${input.tags.join(", ")}` : ""}`;
}
