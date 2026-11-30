// Copy / replace the whole article as plain "markdown-ish" text, so it can be
// sent to ChatGPT (or any AI) and pasted back in one go. Media blocks travel
// as [IMAGEN n] / [VIDEO n] markers and are restored as the SAME blocks, so a
// round-trip through an AI never loses photos or videos.

import { unwrapAnswer, withCopyPaste } from "@/lib/chatgpt";
import { cleanInline, newId, plainText, type Block } from "./blockModel";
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
  return withCopyPaste(`Eres la mesa editorial de NEXUS, un medio digital que compite con ESPN, The Athletic, Marca y El Tiempo. La mesa la forman: un editor jefe con 30 años cerrando portadas, un periodista de datos con 25 años convirtiendo estadísticas en historias, un editor visual que diseña infografías para medios de referencia y un editor de redes que hace reels virales. Hoy es ${ctx.today}. El medio publica ${ctx.contentLabel} para lectores de Colombia y Latinoamérica.

MISIÓN
Convierte el material de abajo en una pieza LISTA PARA PUBLICAR sin tocar nada: precisa, original, muy visual y posicionable en Google News y Discover. NEXUS rompe el portal de «leer y leer»: el lector entiende la noticia de un vistazo gracias a cifras, gráficos y comparativas, y el texto aporta el contexto.

PERIODISMO (innegociable)
1. Cero invención. Usa los hechos del material. Si tienes búsqueda web, confirma cifras y fechas en fuentes oficiales o medios de referencia.
2. Si un dato no está confirmado, NO lo escribas: quítalo o atribúyelo («según ${source}»). Está PROHIBIDO dejar marcas, notas o huecos como [VERIFICAR], [CONFIRMAR], [DATO], XX o «pendiente». La respuesta debe poder publicarse tal cual.
3. Originalidad total: nunca repitas más de 6 palabras seguidas del material. Estructura, enfoque y titular propios.
4. Atribución clara: «confirmó el club», «informó ${source}». Declaraciones textuales entre comillas y con quién las dijo.
5. Primer párrafo de máximo 40 palabras: qué, quién, cuándo y dónde, con la palabra clave.
6. Aporta lo que otros no: contexto, antecedentes, rachas, comparación con temporadas o rivales, y cierra con «qué viene» (próximo partido, fecha, rival o consecuencia).
7. Estilo: español neutro, frases de 15–20 palabras, párrafos de 2–3 frases, voz activa, cero relleno y cero clickbait.

VISUALES NATIVOS (el corazón de NEXUS: 4 a 6 por noticia)
NEXUS es un medio visual: la noticia se cuenta con gráficos y el texto aporta el contexto. Se dibujan como gráficos animados en la página (no son imágenes). Ponlos entre párrafos, donde cada uno aporte, con estos formatos EXACTOS:

:::clave Lo que debes saber
Punto clave en una frase
Otro punto clave
:::

:::marcador Nombre del partido
Equipo local | 2
Equipo visitante | 1
23' | Gol de Jugador
51' | Expulsión de Jugador
:::

:::destacado
45 | el dato más fuerte de la noticia, explicado en una frase
:::

:::cifras Título corto
27 | goles en 25 partidos
1,08 | goles por partido
:::

:::comparativa Equipo A vs Equipo B
Puntos | 45 | 42
Goles a favor | 40 | 44
Goles en contra | 18 | 25
:::

:::barras Título del ranking
Nombre o equipo | 27
Nombre o equipo | 24
Fuente: medio u organismo
:::

:::porcentaje Título
Posesión | 58
Precisión de pase | 84
:::

:::racha Últimos 5 partidos
Equipo A | G G E P G
Equipo B | P E G G G
:::

:::tabla Título
Pos | Equipo | PJ | Pts
1 | Equipo | 18 | 40
2 | Equipo | 18 | 37
:::

:::cronologia Título
12 de marzo de 2024 | Lo que pasó
2025 | Lo que pasó
:::

Reglas de los visuales:
- Justo después del primer párrafo va un :::clave de 3 a 4 puntos.
- Partido jugado: :::marcador con los goles y momentos clave. Antes de un partido: :::racha y :::comparativa.
- Siempre que exista, un :::destacado con la cifra más potente.
- Elige el visual que mejor cuente cada dato: ranking → barras; duelo → comparativa; proporción → porcentaje; posiciones → tabla; historia → cronologia.
- Solo datos reales y confirmados; los números en la columna de valor (puedes añadir %, M, €). De 2 a 8 filas por visual. En :::racha usa G (ganó), E (empató), P (perdió).
- Nada de texto dentro de los ::: fuera de las filas y una línea opcional «Fuente:».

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
1: gancho que frena el scroll (máximo 8 palabras)
2: el hecho principal (máximo 22 palabras)
3: GRÁFICO 2
4: GRÁFICO 3
5: qué viene ahora (máximo 22 palabras)
6: pregunta para que comenten
(«GRÁFICO n» pone en el reel el visual número n de la noticia, contando en orden de aparición; usa los 2 o 3 más impactantes. Máximo 8 diapositivas.)
Pie: texto del post para TikTok (máximo 150 caracteres) y 4–6 hashtags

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
/** chart: a ::: chart source; the slide shows that chart (blocks/visuals.ts). */
export type ReelSlide = { text: string; chart?: string };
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

const CHART_REF = /^\[?\s*GR[AÁ]FICO\s*(\d+)\s*\]?\.?$/i;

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
      slides.push({ text: ref ? "" : text });
      continue;
    }
    const kv = keyValue(line);
    if (kv && /^(pie|caption|descripcion|texto del post|copy)/.test(kv[0])) { caption = kv[1]; continue; }
    if (kv && /^hashtags?$/.test(kv[0])) { caption = `${caption} ${kv[1]}`.trim(); continue; }
    if (/^#\w/.test(line) && caption) caption = `${caption} ${line}`; // hashtags on their own line
  }
  return slides.length ? { slides, caption, refs } : null;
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

  for (const raw of lines) {
    const line = raw.trim();

    // ::: chart fences (blocks/visuals.ts)
    if (fence) {
      if (VISUAL_CLOSE.test(line)) {
        const visual = parseVisual(fence.kind, fence.title, fence.lines);
        if (visual) { blocks.push({ id: newId(), type: "raw", html: renderVisual(visual) }); visuals += 1; chartSources.push(visualSource(visual)); }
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
  if (fence) { // unclosed fence at the end of the answer: still try to draw it
    const visual = parseVisual(fence.kind, fence.title, fence.lines);
    if (visual) { blocks.push({ id: newId(), type: "raw", html: renderVisual(visual) }); visuals += 1; chartSources.push(visualSource(visual)); }
  }
  flush();

  // Reel: "GRÁFICO n" slides become that chart; refs to charts that don't exist are dropped.
  let reel: ParsedReel | null = null;
  if (reelDraft) {
    const slides = reelDraft.slides.flatMap((slide, i) => {
      const n = reelDraft.refs.get(i);
      if (n === undefined) return slide.text ? [slide] : [];
      const chart = chartSources[n - 1];
      return chart ? [{ text: "", chart }] : [];
    }).slice(0, 8);
    reel = slides.length ? { slides, caption: reelDraft.caption } : null;
  }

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
