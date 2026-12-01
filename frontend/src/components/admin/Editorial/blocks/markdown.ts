// Copy / replace the whole article as plain "markdown-ish" text, so it can be
// sent to ChatGPT (or any AI) and pasted back in one go. Media blocks travel
// as [IMAGEN n] / [VIDEO n] markers and are restored as the SAME blocks, so a
// round-trip through an AI never loses photos or videos.

import { unwrapAnswer, withCopyPaste } from "@/lib/chatgpt";
import { cleanInline, newId, plainText, type Block } from "./blockModel";
import { visualPromptSection } from "@/lib/visual-engine/prompt";
import { CONTEXT_LABEL, readStory, type StoryContext } from "@/lib/visual-engine/intel";
import { parseVisual, renderVisual, VISUAL_CLOSE, VISUAL_OPEN, visualKind, visualSource, visualSourceFromHtml } from "./visuals";

const MEDIA_TYPES = new Set<Block["type"]>(["image", "embed", "placeholder", "divider", "raw"]);

export interface PromptContext {
  title: string;
  excerpt: string;
  blocks: Block[];
  sources: { name: string; url: string }[];
  keyword: string;
  category: string | null;
  contentLabel: string; // e.g. "fútbol (Colombia, Europa y Sudamérica)"
  today: string;        // e.g. "lunes 23 de noviembre de 2026"
}

export const SEO_DELIMITER = "=== SEO ===";
export const COVER_DELIMITER = "=== PORTADA ===";
export const REEL_DELIMITER = "=== REEL ===";

const REEL_BEATS: Partial<Record<StoryContext, string[]>> = {
  final: ["gancho: lo que se juega en la final (título, estrella, ascenso), con un dato", "cuándo y dónde: fecha y hora de la ida y la vuelta, estadio", "GRÁFICO del itinerario o del estadio", "los últimos duelos entre los dos", "GRÁFICO del historial o del camino a la final", "la clave de la serie: el jugador o la ventaja que puede decidirla"],
  cronica: ["gancho: el momento que decidió el partido (minuto o dato), nunca el titular", "cómo se dio esa jugada, en una frase", "GRÁFICO del resultado o del flujo del partido", "la figura del partido y su número", "otro GRÁFICO que explique por qué ganó", "qué significa en la tabla o qué viene"],
  previa: ["gancho: lo que está en juego en este partido", "cómo llega cada uno (su racha real)", "GRÁFICO de la racha, el historial o la probabilidad", "la clave del duelo: el jugador o la zona donde se decide", "hora, estadio y dónde verlo"],
  fichaje: ["gancho: quién llega y por qué es un golpe, con un dato", "quién es: posición, edad, de dónde viene y sus números", "GRÁFICO de su ficha técnica o su temporada", "la operación: monto y años SOLO si son oficiales, frente a los fichajes del club", "GRÁFICO de su evolución o de la comparación con el titular del puesto", "qué cambia en el equipo con él", "cuándo puede debutar y contra quién"],
  mercado: ["gancho: quién lo quiere y por qué ahora, con quién lo informa", "quién es en números: edad, posición, partidos, titularidades y goles de la temporada", "GRÁFICO de su ficha técnica", "el precio: valor de mercado y lo que se negocia según quien lo informa", "GRÁFICO de la línea de tiempo del rumor o del precio frente a traspasos comparables", "qué hueco taparía en el equipo", "qué falta para que se cierre y la próxima fecha clave"],
  lesion: ["gancho: cuánto tiempo estará fuera", "qué le pasó y cuándo, según el parte oficial", "GRÁFICO de lo que el equipo pierde (sus números)", "quién lo reemplaza o cómo se reorganiza el equipo", "fecha probable de regreso y partidos que se pierde"],
  polemica: ["gancho: la jugada en una frase, en presente", "la secuencia exacta: qué pasó y qué se decidió", "qué dice el reglamento", "qué dijeron los protagonistas (cita textual corta)", "qué consecuencia tuvo en el partido"],
  record: ["gancho: la cifra del récord", "a quién superó o iguala y desde cuándo", "GRÁFICO del camino al récord o del ranking", "el contexto: en cuántos partidos o temporadas", "lo próximo que puede romper"],
  historica: ["gancho: la comparación en una frase con dato", "GRÁFICO de la comparación", "en qué gana cada uno", "el matiz que cambia la lectura"],
  clasificacion: ["gancho: cómo quedó la pelea en una frase con puntos", "GRÁFICO de la tabla", "quién depende de sí mismo y quién no", "los partidos que lo definen"],
  trayectoria: ["gancho: el dato que resume su carrera", "de dónde viene", "GRÁFICO de su evolución o sus números", "su momento más alto", "qué sigue para él"],
  declaraciones: ["gancho: la frase más fuerte, textual y corta, con quién la dijo", "el contexto: por qué lo dijo", "la segunda frase importante", "qué responde la otra parte o qué cambia"],
};

/** The reel section of the brief: structure by story type, written to be read aloud. */
export function reelBrief(context: StoryContext): string {
  const beats = REEL_BEATS[context] ?? ["gancho: el dato más fuerte de la noticia, nunca el titular", "el hecho principal con quién, qué y cuándo", "GRÁFICO más impactante de la noticia", "el contexto que nadie más da", "qué viene ahora"];
  const lines = [...beats, "pregunta final: concreta sobre ESTA noticia, con dos opciones (A o B) para que comenten"];
  return `Guion de un reel vertical de 65 a 85 segundos (TikTok solo paga videos de más de 1 minuto; Facebook acepta hasta 90). Cada diapositiva la LEE EN VOZ ALTA un narrador y aparece como subtítulo, así que escribe como se habla.
Arco narrativo de esta noticia (${CONTEXT_LABEL[context].toLowerCase()}), repartido en las 9 a 11 diapositivas (un punto puede ocupar una o dos):
${lines.map((b, i) => `${i + 1}: ${b}`).join("\n")}

Reglas del reel:
- Formato de cada línea: «número: texto». Para un gráfico: «número: GRÁFICO n: lo que dice el narrador sobre ese gráfico» (n = el visual n de la noticia, en orden de aparición). La frase del gráfico dice QUÉ SIGNIFICA su dato principal, con ese número (máximo 22 palabras); nunca lee la tabla entera.
- De 9 a 11 diapositivas, con 2 o 3 gráficos repartidos (nunca dos gráficos seguidos, nunca un gráfico de primero). Si los datos no alcanzan para 9 diapositivas con datos reales, haz menos: nunca relleno.
- TONO: un periodista deportivo costeño de élite contándole la noticia a un amigo: cercano, con calor y ritmo, seguro de cada dato. Frases cortas que respiran: pon una coma donde el narrador debe tomar aire y un punto donde cierra la idea (el narrador hace esas pausas). Verbos fuertes y concretos; sin muletillas, sin «bueno», sin «pues».
- El gancho tiene máximo 10 palabras; las demás, de 12 a 22 palabras. Una idea por diapositiva.
- HILO CONDUCTOR: el reel cuenta UNA historia de principio a fin. Cada diapositiva continúa la anterior (causa → efecto, antes → después, pregunta → respuesta) y lo que dice el narrador es exactamente lo que se ve en pantalla en ese momento.
- Cada diapositiva aporta un dato NUEVO: nada se repite entre diapositivas, ni con el titular, ni con la entradilla. No empieces dos diapositivas con la misma palabra.
- Habla natural: sin paréntesis, sin siglas raras, sin emojis, sin hashtags, sin comillas largas. Los números como se escriben normalmente (2026/27, 3-1, 45'): el narrador ya sabe leerlos.
- PROHIBIDO: «¿Tú qué opinas?», «no te lo pierdas», «increíble», «impresionante», «atención», «lo que pasó», «te contamos», «en este video», «sin duda», «histórico» o «épico» sin un dato que lo pruebe.
- Solo datos confirmados de la noticia; si falta un dato, quita la diapositiva en lugar de inventarla.
Pie: texto del post (máximo 150 caracteres, distinto al gancho) y 4 a 6 hashtags de equipos, jugadores y competición.`;
}

/**
 * Brief for ChatGPT written the way a newsroom of veterans (20–30 years:
 * editor-in-chief, data journalist, visual editor, social editor) briefs a
 * writer. ONE answer brings back everything the story needs, so the editor
 * pastes once: body + native charts + SEO + cover art direction + TikTok reel.
 * Nothing comes back "to verify": unconfirmed facts are left out, never marked.
 */
export function buildAiPrompt(ctx: PromptContext): string {
  const sources = ctx.sources.length
    ? ctx.sources.map((s, i) => `${i + 1}. ${s.name}${s.url ? ` — ${s.url}` : ""}`).join("\n")
    : "(sin fuente registrada: trabaja solo con los datos del texto)";
  const source = ctx.sources[0]?.name ?? "la fuente";
  const paragraphs = ctx.blocks.filter((b) => b.type === "paragraph").map((b) => plainText((b as { html: string }).html)).filter(Boolean);
  const story = readStory({ title: ctx.title, excerpt: ctx.excerpt, paragraphs });
  return withCopyPaste(`Eres la mesa editorial de NEXUS, un medio digital que compite con ESPN, The Athletic, Marca y El Tiempo. La mesa la forman: un editor jefe con 30 años cerrando portadas, un periodista de datos con 25 años convirtiendo estadísticas en historias, un editor visual que diseña infografías para medios de referencia y un editor de redes que hace reels virales. Hoy es ${ctx.today}. El medio publica ${ctx.contentLabel} para lectores de Colombia y Latinoamérica.

MISIÓN
El material de abajo es solo el punto de partida. Tu trabajo es convertirlo en LA pieza de referencia sobre este tema: la que el lector guarda y comparte porque trae todo lo que necesita saber, mejor contado que en cualquier otro medio. Primero piensa qué necesita saber alguien que sigue esta historia (abajo tienes la estructura y la lista de datos de este tipo de noticia), investiga esos datos y después escribe. Lista para publicar sin tocar nada: precisa, original, muy visual y posicionable en Google News y Discover. NEXUS rompe el portal de «leer y leer»: el lector entiende la noticia de un vistazo gracias a cifras, gráficos y comparativas, y el texto aporta el contexto y la emoción.

PERIODISMO (innegociable)
1. Cero invención. Usa los hechos del material. Si tienes búsqueda web, confirma cifras y fechas en fuentes oficiales o medios de referencia.
2. Si un dato no está confirmado, NO lo escribas: quítalo o atribúyelo («según ${source}»). Está PROHIBIDO dejar marcas, notas o huecos como [VERIFICAR], [CONFIRMAR], [DATO], XX o «pendiente». La respuesta debe poder publicarse tal cual.
3. Originalidad total: nunca repitas más de 6 palabras seguidas del material. Estructura, enfoque y titular propios.
4. Atribución clara: «confirmó el club», «informó ${source}». Declaraciones textuales entre comillas y con quién las dijo.
5. Primer párrafo de máximo 40 palabras: qué, quién, cuándo y dónde, con la palabra clave.
6. Aporta lo que otros no: contexto, antecedentes, rachas, comparación con temporadas o rivales, y cierra con «qué viene» (próximo partido, fecha, rival o consecuencia).
7. Estilo: español neutro, frases de 15–20 palabras, párrafos de 2–3 frases, voz activa, cero relleno y cero clickbait.
8. Cero repetición: titular, entradilla, primer párrafo y subtítulos dicen cosas DISTINTAS. Ninguna idea ni frase aparece dos veces; varía los verbos (no «confirmó» ni «aseguró» más de una vez) y no cierres párrafos con la misma fórmula.

NARRATIVA ÉPICA (lo que convierte un dato en una historia, sin inventar nada)
- El titular promete algo concreto y la nota lo cumple: tensión + dato + protagonista («Junior se juega la novena estrella ante un Medellín que no pierde hace 9 partidos»), nunca un resumen plano ni clickbait.
- La entradilla dice por qué esto importa HOY: lo que está en juego (dinero, historia, orgullo, un título, una rivalidad).
- El primer párrafo abre con el hecho más fuerte, contado con ritmo; después, la nota avanza como un relato: cada sección responde la pregunta que dejó la anterior.
- Subtítulos que cuentan algo («Un delantero de 14 goles por 18 millones», nunca «Contexto» o «Conclusión»).
- El contexto que nadie más da: el precedente histórico, la comparación que sorprende, el dato que cambia la lectura.
- Voz de periodista de élite: criterio, verbos fuertes, frases que suenan bien leídas en voz alta. Los adjetivos («histórico», «brutal», «épico») solo cuando un dato los respalda en la misma frase.
- Cierre con peso: qué viene, cuándo y por qué el lector debe estar pendiente.
- Una salvedad se dice UNA vez y en su lugar («Junior no ha presentado oferta formal, según el propio Char»). Repetir «no está confirmado», «no representa un acuerdo» o «por ahora» en cada párrafo es relleno: cada párrafo debe traer un dato nuevo.
- La noticia es el protagonista, no el formato: si un dirigente habló de un jugador, el lector quiere saber quién es ese jugador, cuánto rinde, cuánto vale y qué tan real es que llegue.

${visualPromptSection(source, story.context, ctx.title)}

SEO
- Palabra clave principal: «${ctx.keyword || "elige la más buscada del tema"}» (cámbiala si hay una mejor; debe ser lo que la gente busca en Google).
- Titular de 50–65 caracteres, informativo, con la palabra clave al inicio. Sin mayúsculas sostenidas ni signos repetidos.
- Un subtítulo (##) cada 200–300 palabras; al menos uno con la palabra clave o una variante.
- Extensión: 500–800 palabras de texto (los visuales aparte). Si no hay más datos, más corto y exacto.

IMÁGENES
- Deja cada marca [IMAGEN n] o [VIDEO n] existente en su lugar, sin modificarla.
- Prioriza los visuales nativos sobre las fotos. Solo si una escena aporta algo que un gráfico no puede, añade como máximo UNA línea sola así: [IMAGEN NUEVA: escena concreta y potente | TEXTO CORTO EN LA IMAGEN]

FORMATO DE RESPUESTA (exacto, en este orden)
# Titular
**Entradilla:** una o dos frases (100–200 caracteres) con el hecho y por qué importa.

Párrafos separados por una línea en blanco, subtítulos con «## » y citas destacadas con «> ».

${SEO_DELIMITER}
Palabra clave: ...
Título SEO: ... (40–60 caracteres)
Meta descripción: ... (120–155 caracteres, con la palabra clave)
Slug: ... (minúsculas, guiones, máximo 6 palabras)
Etiquetas: equipo, jugador, competición (3 a 6)

${COVER_DELIMITER}
Escena: la imagen de portada más impactante para esta noticia, concreta (lugar, momento, luz, emoción, colores de los equipos). Sin personas reales reconocibles.
Texto en imagen: máximo 6 palabras en mayúsculas, el golpe de la noticia.

${REEL_DELIMITER}
${reelBrief(story.context)}

FUENTES DEL MATERIAL
${sources}
${ctx.category ? `
SECCIÓN: ${ctx.category}` : ""}

MATERIAL
---
${toMarkdown(ctx.title, ctx.excerpt, ctx.blocks).trim()}
---`);
}

function inlineToMarkdown(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<(strong|b)>([\s\S]*?)<\/\1>/gi, "**$2**")
    .replace(/<(em|i)>([\s\S]*?)<\/\1>/gi, "*$2*")
    .replace(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, "[$2]($1)")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function mediaLabel(block: Block, n: number): string {
  if (block.type === "embed") return `[VIDEO ${n}]`;
  if (block.type === "image" && plainText(block.caption)) return `[IMAGEN ${n}: ${plainText(block.caption)}]`;
  return `[IMAGEN ${n}]`;
}

/** A native chart (blocks/visuals.ts) stored as a raw block. */
export function isVisualBlock(block: Block): boolean {
  return block.type === "raw" && visualSourceFromHtml(block.html) !== null;
}

/** Blocks that travel as [IMAGEN n]/[VIDEO n] markers (charts travel as their own text). */
function isMediaBlock(block: Block): boolean {
  return MEDIA_TYPES.has(block.type) && block.type !== "divider" && !isVisualBlock(block);
}

/** Whole article -> text. Media blocks become numbered markers; charts their ::: source. */
export function toMarkdown(title: string, excerpt: string, blocks: Block[]): string {
  const out: string[] = [];
  if (title.trim()) out.push(`# ${title.trim()}`);
  if (excerpt.trim()) out.push(`**Entradilla:** ${excerpt.trim()}`);
  let media = 0;
  for (const block of blocks) {
    if (block.type === "raw" && isVisualBlock(block)) { out.push(visualSourceFromHtml(block.html)!); continue; }
    if (block.type === "image" && !block.src) continue; // empty slot: nothing to send
    if (MEDIA_TYPES.has(block.type)) {
      if (block.type === "divider") { out.push("---"); continue; }
      media += 1;
      out.push(mediaLabel(block, media));
      continue;
    }
    if (block.type === "paragraph") out.push(inlineToMarkdown(block.html));
    if (block.type === "heading") out.push(`${block.level === 2 ? "##" : "###"} ${inlineToMarkdown(block.html)}`);
    if (block.type === "quote") out.push(`> ${inlineToMarkdown(block.html)}`);
    if (block.type === "list") {
      const items = Array.from(block.html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)).map((m) => inlineToMarkdown(m[1])).filter(Boolean);
      out.push(items.map((item, i) => (block.ordered ? `${i + 1}. ${item}` : `- ${item}`)).join("\n"));
    }
  }
  return out.filter((line) => line.trim()).join("\n\n") + "\n";
}

const PROVENANCE_LINE = /^(fuente|oficial|c[aá]lculo)\s*:/i;

/**
 * Label/value visuals (ficha, estadio) also accept "Posición: Extremo" rows —
 * the way ChatGPT often writes a player card — read as "Posición | Extremo".
 */
function labelValueRows(kind: string, lines: string[]): string[] {
  const k = visualKind(kind);
  if (k !== "ficha" && k !== "estadio") return lines;
  return lines.map((line) => {
    const t = line.replace(/^\s*[-*•]\s+/, "").replace(/\*\*/g, "");
    if (t.includes("|") || PROVENANCE_LINE.test(t)) return line;
    const m = t.match(/^([^:|]{1,40}):\s+(.+)$/);
    return m ? `${m[1].trim()} | ${m[2].trim()}` : line;
  });
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Inline markdown -> the inline HTML text blocks accept. */
export function markdownInline(text: string): string {
  const html = escapeHtml(text.trim())
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/__([^_]+)__/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, "$1<em>$2</em>")
    .replace(/(^|[\s(])_([^_\s][^_]*?)_(?=[\s).,;:!?]|$)/g, "$1<em>$2</em>");
  return cleanInline(html);
}

export type ParsedSeo = {
  keyword?: string;
  seoTitle?: string;
  seoDescription?: string;
  slug?: string;
  tags?: string[];
};

export type ParsedCover = { scene?: string; text?: string };
/**
 * One reel slide. chart: a ::: chart source drawn as the whole slide (blocks/visuals.ts).
 * image: undefined = the story's photos rotate in; null = brand background; a URL = that photo.
 * seconds: fixed on-screen time (else computed from the text). beat: narrative role (reelStory.ts).
 */
export type ReelSlide = { text: string; chart?: string; image?: string | null; seconds?: number; beat?: string };
export type ParsedReel = { slides: ReelSlide[]; caption: string };

export type ParsedArticle = {
  title: string | null;
  excerpt: string | null;
  blocks: Block[];
  restoredMedia: number;
  droppedMedia: number;
  seo: ParsedSeo;
  /** Native charts created from ::: fences. */
  visuals: number;
  /** [IMAGEN NUEVA: …] slots waiting for an image. */
  newImages: number;
  cover: ParsedCover;
  reel: ParsedReel | null;
};

const SECTION_HEADER = /^\s*(={2,}|-{2,}|#{1,3})?\s*\**\s*(SEO|DATOS SEO|PAQUETE SEO|PORTADA|IMAGEN DE PORTADA|REEL|REEL TIKTOK|TIKTOK)\s*\**\s*(={2,}|-{2,})?\s*:?\s*$/i;

/** Body + the trailing "=== NAME ===" sections, keyed by normalised name. */
function splitSections(text: string): { body: string; sections: Record<"seo" | "cover" | "reel", string[]> } {
  const sections: Record<"seo" | "cover" | "reel", string[]> = { seo: [], cover: [], reel: [] };
  const lines = text.split("\n");
  const body: string[] = [];
  let current: keyof typeof sections | null = null;
  for (const line of lines) {
    const header = line.match(SECTION_HEADER);
    if (header) {
      const name = fold(header[2]);
      current = name.includes("seo") ? "seo" : name.includes("portada") ? "cover" : "reel";
      continue;
    }
    if (current) sections[current].push(line);
    else body.push(line);
  }
  return { body: body.join("\n"), sections };
}

function fold(value: string): string {
  return value.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

function keyValue(raw: string): [string, string] | null {
  const m = raw.replace(/\*\*|__/g, "").replace(/^\s*[-*•]\s+/, "").match(/^\s*([^:]{1,30}):\s*(.+?)\s*$/);
  return m ? [fold(m[1]), m[2].replace(/^["«“]|["»”]$/g, "").trim()] : null;
}

function parseCover(lines: string[]): ParsedCover {
  const cover: ParsedCover = {};
  for (const raw of lines) {
    const kv = keyValue(raw);
    if (!kv || !kv[1] || kv[1] === "...") continue;
    if (/^(escena|imagen|descripcion)/.test(kv[0])) cover.scene = kv[1];
    else if (/^(texto|titular|texto en (la )?imagen)/.test(kv[0])) cover.text = kv[1].replace(/^["«“]|["»”]$/g, "");
  }
  return cover;
}

/** "GRÁFICO 2" or "GRÁFICO 2: what the narrator says over it". */
const CHART_REF = /^\[?\s*GR[AÁ]FICO\s*(\d+)\s*\]?\s*(?:[:.\-–—]\s*(.*))?$/i;

/** Reel lines; "GRÁFICO n" slides are resolved against the answer's charts by the caller. */
function parseReel(lines: string[]): (ParsedReel & { refs: Map<number, number> }) | null {
  const slides: ReelSlide[] = [];
  const refs = new Map<number, number>(); // slide index -> chart number (1-based)
  let caption = "";
  for (const raw of lines) {
    const line = raw.replace(/\*\*|__/g, "").trim();
    if (!line) continue;
    const numbered = line.match(/^(?:diapositiva|slide|escena)?\s*(\d{1,2})\s*[:.)-]\s*(.+)$/i);
    if (numbered) {
      const text = numbered[2].trim();
      const ref = text.match(CHART_REF);
      if (ref) refs.set(slides.length, Number(ref[1]));
      slides.push({ text: ref ? (ref[2] ?? "").trim() : text });
      continue;
    }
    const kv = keyValue(line);
    if (kv && /^(pie|caption|descripcion|texto del post|copy)/.test(kv[0])) { caption = kv[1]; continue; }
    if (kv && /^hashtags?$/.test(kv[0])) { caption = `${caption} ${kv[1]}`.trim(); continue; }
    if (/^#\w/.test(line) && caption) caption = `${caption} ${line}`; // hashtags on their own line
  }
  return slides.length ? { slides, caption, refs } : null;
}

/** "GRÁFICO n" slides become that chart (refs to charts that don't exist are dropped). */
function resolveReel(draft: ParsedReel & { refs: Map<number, number> }, charts: string[]): ParsedReel | null {
  const slides = draft.slides.flatMap((slide, i) => {
    const n = draft.refs.get(i);
    if (n === undefined) return slide.text ? [slide] : [];
    const chart = charts[n - 1];
    // The line after "GRÁFICO n:" is what the narrator says over that chart.
    return chart ? [{ text: slide.text, chart }] : [];
  }).slice(0, 12);
  return slides.length ? { slides, caption: draft.caption } : null;
}

/**
 * A reel script pasted on its own (the answer to the reel prompt): numbered
 * lines, "GRÁFICO n: …" lines over the article's charts (in article order),
 * "Pie: …". Code fences and a "=== REEL ===" header are tolerated.
 */
export function parseReelScript(text: string, charts: string[]): ParsedReel | null {
  const lines = text.replace(/\r/g, "").replace(/```[a-z]*\n?/gi, "").split("\n").filter((l) => !SECTION_HEADER.test(l));
  const draft = parseReel(lines);
  return draft ? resolveReel(draft, charts) : null;
}

function slugify(value: string): string {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/https?:\/\/[^/]+\/(noticia\/)?/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 90);
}

/** Splits off and parses the "=== SEO ===" block (key: value lines). */
function extractSeo(text: string): { body: string; seo: ParsedSeo } {
  const lines = text.split("\n");
  const at = lines.findIndex((l) => /^\s*(={2,}|-{2,}|#{1,3})?\s*\**\s*(SEO|DATOS SEO|PAQUETE SEO)\s*\**\s*(={2,}|-{2,})?\s*:?\s*$/i.test(l));
  if (at === -1) return { body: text, seo: {} };
  const seo: ParsedSeo = {};
  for (const raw of lines.slice(at + 1)) {
    const m = raw.replace(/\*\*|__/g, "").replace(/^\s*[-*•]\s+/, "").match(/^\s*([^:]{3,30}):\s*(.+?)\s*$/);
    if (!m) continue;
    const key = m[1].normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
    const value = m[2].replace(/^["«“]|["»”]$/g, "").replace(/\s*\((\d+[–-]\d+|\d+)\s*caracteres\)\s*$/i, "").trim();
    if (!value || value === "...") continue;
    if (/^(palabra clave|keyword|focus keyword|palabra clave principal)$/.test(key)) seo.keyword = value;
    else if (/^(titulo seo|seo title|meta title|titulo)$/.test(key)) seo.seoTitle = value;
    else if (/^(meta descripcion|meta description|descripcion|descripcion seo)$/.test(key)) seo.seoDescription = value;
    else if (/^(slug|url)$/.test(key)) seo.slug = slugify(value);
    else if (/^(etiquetas|tags|palabras clave secundarias)$/.test(key)) {
      seo.tags = value.split(/[,;|]/).map((t) => t.trim().replace(/^#/, "")).filter(Boolean).slice(0, 10);
    }
  }
  return { body: lines.slice(0, at).join("\n"), seo };
}

const MEDIA_MARKER = /^\[(IMAGEN|IMAGE|VIDEO|FOTO)\s*(\d+)[^\]]*\]$/i;
const NEW_IMAGE_MARKER = /^\[(?:IMAGEN|IMAGE|FOTO)\s+NUEVA\s*\d*\s*:\s*([^\]]+)\]$/i;
const EXCERPT_LINE = /^(\*\*|__)?\s*(entradilla|lead|bajada|sumario)\s*:?\s*(\*\*|__)?\s*:?\s*/i;

/**
 * Text (from ChatGPT, Word, anywhere) -> blocks. `previous` are the current
 * blocks: [IMAGEN n]/[VIDEO n] markers bring back the n-th media block from
 * them; media the text no longer mentions is appended at the end, never lost.
 */
export function fromMarkdown(input: string, previous: Block[] = []): ParsedArticle {
  const { body: rest, sections } = splitSections(unwrapAnswer(input));
  const { body: text, seo } = extractSeo(sections.seo.length ? `${rest}\n${SEO_DELIMITER}\n${sections.seo.join("\n")}` : rest);
  const cover = parseCover(sections.cover);
  const reelDraft = parseReel(sections.reel);
  const chartSources: string[] = [];
  const media = previous.filter(isMediaBlock);
  const used = new Set<number>();
  let title: string | null = null;
  let excerpt: string | null = null;
  let visuals = 0;
  let newImages = 0;
  const blocks: Block[] = [];

  const lines = text.replace(/\r/g, "").replace(/^\s*```[a-z]*\n|\n```\s*$/g, "").split("\n");
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let fence: { kind: string; title: string; lines: string[] } | null = null;

  const flushParagraph = () => {
    const joined = paragraph.join(" ").trim();
    paragraph = [];
    if (!joined) return;
    if (excerpt === null && blocks.length === 0 && EXCERPT_LINE.test(joined)) {
      excerpt = plainText(markdownInline(joined.replace(EXCERPT_LINE, "")));
      return;
    }
    blocks.push({ id: newId(), type: "paragraph", html: markdownInline(joined) });
  };
  const flushList = () => {
    if (list && list.items.length) {
      blocks.push({ id: newId(), type: "list", ordered: list.ordered, html: list.items.map((i) => `<li>${markdownInline(i)}</li>`).join("") });
    }
    list = null;
  };
  const flush = () => { flushParagraph(); flushList(); };
  /**
   * A ::: block -> native visual. One NEXUS can't read is NEVER dropped in silence:
   * it stays as a [VERIFICAR …] line with its rows, so the editor sees it, fixes it
   * in the visual studio, and publishing waits until it's resolved.
   */
  const drawFence = (f: { kind: string; title: string; lines: string[] }) => {
    flush();
    const visual = parseVisual(f.kind, f.title, labelValueRows(f.kind, f.lines));
    if (visual) {
      blocks.push({ id: newId(), type: "raw", html: renderVisual(visual) });
      visuals += 1;
      chartSources.push(visualSource(visual));
      return;
    }
    const rows = f.lines.filter(Boolean).join(" / ");
    blocks.push({ id: newId(), type: "paragraph", html: escapeHtml(`[VERIFICAR: NEXUS no pudo leer el gráfico «${f.kind}${f.title ? ` ${f.title}` : ""}». Créalo con «Agregar visual» y borra esta línea. Filas: ${rows}]`) });
  };

  for (const raw of lines) {
    const line = raw.trim();

    // ::: chart fences (blocks/visuals.ts)
    if (fence) {
      if (VISUAL_CLOSE.test(line)) {
        drawFence(fence);
        fence = null;
      } else {
        fence.lines.push(line);
      }
      continue;
    }
    const open = line.match(VISUAL_OPEN);
    if (open && visualKind(open[1])) {
      flush();
      fence = { kind: open[1], title: open[2] ?? "", lines: [] };
      continue;
    }

    if (!line) { flush(); continue; }

    const newImage = line.match(NEW_IMAGE_MARKER);
    if (newImage) {
      flush();
      blocks.push({ id: newId(), type: "image", src: "", caption: "", alt: "", brief: newImage[1].trim() });
      newImages += 1;
      continue;
    }

    const marker = line.match(MEDIA_MARKER);
    if (marker) {
      flush();
      const index = Number(marker[2]) - 1;
      const original = media[index];
      if (original && !used.has(index)) {
        used.add(index);
        blocks.push(original);
      }
      continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) { flush(); blocks.push({ id: newId(), type: "divider" }); continue; }

    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      flush();
      const level = heading[1].length;
      const content = heading[2].replace(/\s*#+\s*$/, "");
      if (level === 1 && title === null && blocks.length === 0) { title = plainText(markdownInline(content)); continue; }
      blocks.push({ id: newId(), type: "heading", level: level <= 2 ? 2 : 3, html: markdownInline(content) });
      continue;
    }
    if (line.startsWith(">")) {
      flush();
      blocks.push({ id: newId(), type: "quote", html: markdownInline(line.replace(/^>\s?/, "")) });
      continue;
    }
    const bullet = line.match(/^([-*•]|\d+[.)])\s+(.*)$/);
    if (bullet) {
      flushParagraph();
      const ordered = /\d/.test(bullet[1]);
      if (!list || list.ordered !== ordered) { flushList(); list = { ordered, items: [] }; }
      list.items.push(bullet[2]);
      continue;
    }
    if (excerpt === null && blocks.length === 0 && EXCERPT_LINE.test(line)) {
      flush();
      excerpt = plainText(markdownInline(line.replace(EXCERPT_LINE, "")));
      continue;
    }
    flushList();
    paragraph.push(line);
  }
  if (fence) drawFence(fence); // unclosed fence at the end of the answer: still try to draw it
  flush();

  // Reel: "GRÁFICO n" slides become that chart; refs to charts that don't exist are dropped.
  const reel = reelDraft ? resolveReel(reelDraft, chartSources) : null;

  // Media the new text didn't mention is kept at the end -- never silently lost.
  const leftover = media.filter((_, i) => !used.has(i));
  return {
    title, excerpt, blocks: [...blocks, ...leftover], restoredMedia: used.size, droppedMedia: leftover.length, seo,
    visuals, newImages, cover, reel,
  };
}

/** Heuristic: does pasted text carry structure worth converting (headings, lists, markers)? */
export function looksStructured(text: string): boolean {
  return /^(#{1,6}\s|>\s|[-*•]\s|\d+[.)]\s|\[(IMAGEN|VIDEO)\s*\d+)/im.test(text);
}
