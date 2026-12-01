// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { parseHtml, serialize, type Block } from "./blockModel";
import { fromMarkdown, looksStructured, markdownInline, toMarkdown } from "./markdown";

const article = parseHtml(`<article><p>Primer <strong>párrafo</strong> con <a href="https://x.test">enlace</a>.</p>
<h2>Las claves</h2><figure><img src="https://cdn/a.jpg" alt="Gol"><figcaption>Foto: AP</figcaption></figure>
<ul><li>uno</li><li>dos</li></ul><blockquote><p>Una cita</p></blockquote>
<figure><iframe src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"></iframe></figure><p>Cierre.</p></article>`);

describe("copy / replace whole article", () => {
  it("exports a clean, AI-friendly text with media markers", () => {
    const md = toMarkdown("Millonarios gana", "La idea principal.", article);
    expect(md).toBe([
      "# Millonarios gana", "**Entradilla:** La idea principal.",
      "Primer **párrafo** con [enlace](https://x.test).", "## Las claves", "[IMAGEN 1: Foto: AP]",
      "- uno\n- dos", "> Una cita", "[VIDEO 2]", "Cierre.",
    ].join("\n\n") + "\n");
  });

  it("round-trips without losing a single block", () => {
    const md = toMarkdown("T", "E", article);
    const parsed = fromMarkdown(md, article);
    expect(parsed.title).toBe("T");
    expect(parsed.excerpt).toBe("E");
    expect(serialize(parsed.blocks)).toBe(serialize(article));
    expect(parsed.restoredMedia).toBe(2);
  });

  it("restores the SAME photo/video blocks where the AI kept the markers", () => {
    const aiText = `# Titular nuevo\n\n**Entradilla:** Resumen nuevo\n\n[VIDEO 2]\n\nTexto reescrito por la IA.\n\n## Subtítulo\n\n[IMAGEN 1]`;
    const parsed = fromMarkdown(aiText, article);
    const media = parsed.blocks.filter((b) => b.type === "image" || b.type === "embed");
    expect(parsed.blocks[0].type).toBe("embed");
    expect(media.map((b) => b.id)).toEqual([article[5].id, article[2].id]);
  });

  it("never loses media the AI dropped: appended at the end", () => {
    const parsed = fromMarkdown("Solo texto nuevo.", article);
    expect(parsed.droppedMedia).toBe(2);
    expect(parsed.blocks.slice(-2).map((b) => b.type)).toEqual(["image", "embed"]);
  });

  it("parses ChatGPT-style output: headings, lists, quotes, bold, numbered lists", () => {
    const parsed = fromMarkdown("## Claves\n\n1. Uno\n2. Dos\n\n* a\n* b\n\n> \"Estoy feliz\", dijo.\n\nTexto con **negrita** y _cursiva_.\nSigue el mismo párrafo.");
    const types = parsed.blocks.map((b: Block) => b.type);
    expect(types).toEqual(["heading", "list", "list", "quote", "paragraph"]);
    expect(parsed.blocks[1]).toMatchObject({ ordered: true, html: "<li>Uno</li><li>Dos</li>" });
    expect(parsed.blocks[4]).toMatchObject({ html: "Texto con <strong>negrita</strong> y <em>cursiva</em>. Sigue el mismo párrafo." });
  });

  it("strips code fences and dangerous HTML from pasted text", () => {
    const parsed = fromMarkdown("```markdown\nHola <script>alert(1)</script> mundo\n```");
    expect(serialize(parsed.blocks)).toBe("<article><p>Hola &lt;script&gt;alert(1)&lt;/script&gt; mundo</p></article>");
  });

  it("keeps links but only http(s)", () => {
    expect(markdownInline("[ok](https://a.test) [bad](javascript:alert(1))")).toBe('<a href="https://a.test">ok</a> [bad](javascript:alert(1))');
  });

  it("detects structured paste", () => {
    expect(looksStructured("## Sub\ntexto")).toBe(true);
    expect(looksStructured("solo un texto normal\ncon dos líneas")).toBe(false);
  });
});

describe("ChatGPT round-trip contract", () => {
  const ctx = {
    title: "Millonarios gana", excerpt: "Resumen", blocks: article, keyword: "Millonarios", category: "Fútbol colombiano",
    contentLabel: "noticias de fútbol (Liga BetPlay)", today: "lunes 23 de noviembre de 2026",
    sources: [{ name: "AS Colombia", url: "https://as.test/1" }],
  };

  it("briefs like a veteran newsroom and embeds everything the AI needs", async () => {
    const { buildAiPrompt, SEO_DELIMITER, COVER_DELIMITER, REEL_DELIMITER } = await import("./markdown");
    const prompt = buildAiPrompt(ctx);
    for (const piece of ["30 años", "Google News", "PROHIBIDO dejar marcas", "6 palabras seguidas", "Primer párrafo de máximo 40 palabras",
      ":::cifras", ":::barras", ":::comparativa", ":::ficha", ":::marcador", ":::porcentaje", ":::tabla", ":::destacado", "DATOS QUE DEBES CONSEGUIR", "TONO:", "GRÁFICO n", "LEE EN VOZ ALTA", "dato NUEVO", "PROHIBIDO: «¿Tú qué opinas?»", "dos opciones (A o B)", "Cero repetición", "[IMAGEN NUEVA:", COVER_DELIMITER, REEL_DELIMITER,
      "«Millonarios»", SEO_DELIMITER, "Meta descripción:", "AS Colombia — https://as.test/1", "lunes 23 de noviembre",
      "SECCIÓN: Fútbol colombiano", "[IMAGEN 1: Foto: AP]", "# Millonarios gana"]) {
      expect(prompt).toContain(piece);
    }
    // A match report only lists the formats it can use: no stadium drawing or countdown menu.
    expect(prompt).not.toContain(":::estadio");
    expect(prompt).not.toContain(":::itinerario");
  });

  it("the reel structure follows the story type", async () => {
    const { reelBrief } = await import("./markdown");
    expect(reelBrief("cronica")).toContain("el momento que decidió el partido");
    expect(reelBrief("fichaje")).toContain("quién llega y por qué es un golpe");
    expect(reelBrief("mercado")).toContain("titularidades");
    expect(reelBrief("lesion")).toContain("cuánto tiempo estará fuera");
    expect(reelBrief("general")).toContain("pregunta final");
  });

  it("maps a typical ChatGPT answer back: body, header, SEO fields, tags and photos", async () => {
    const { fromMarkdown: parse } = await import("./markdown");
    const answer = [
      "# Millonarios vence a Santa Fe y es líder de la Liga BetPlay",
      "", "**Entradilla:** El equipo azul ganó 2-1 el clásico y depende de sí mismo.", "",
      "Millonarios venció 2-1 a Santa Fe en El Campín, según confirmó el club.", "", "[IMAGEN 1]", "",
      "## Qué viene para Millonarios", "", "El próximo partido es el domingo [VERIFICAR].", "", "[VIDEO 2]", "",
      "=== SEO ===",
      "**Palabra clave:** Millonarios Santa Fe",
      "Título SEO: Millonarios vence a Santa Fe y es líder (52 caracteres)",
      "Meta descripción: «Millonarios ganó 2-1 el clásico ante Santa Fe en El Campín y llega líder a la última fecha de los cuadrangulares.»",
      "Slug: Millonarios Vence a Santa Fe Líder",
      "Etiquetas: Millonarios, Santa Fe, Liga BetPlay, #Clásico",
    ].join("\n");
    const parsed = parse(answer, article);
    expect(parsed.title).toBe("Millonarios vence a Santa Fe y es líder de la Liga BetPlay");
    expect(parsed.excerpt).toBe("El equipo azul ganó 2-1 el clásico y depende de sí mismo.");
    expect(parsed.seo).toEqual({
      keyword: "Millonarios Santa Fe",
      seoTitle: "Millonarios vence a Santa Fe y es líder",
      seoDescription: "Millonarios ganó 2-1 el clásico ante Santa Fe en El Campín y llega líder a la última fecha de los cuadrangulares.",
      slug: "millonarios-vence-a-santa-fe-lider",
      tags: ["Millonarios", "Santa Fe", "Liga BetPlay", "Clásico"],
    });
    expect(parsed.blocks.map((b) => b.type)).toEqual(["paragraph", "image", "heading", "paragraph", "embed"]);
    expect(serialize(parsed.blocks)).not.toContain("SEO");   // the SEO package never leaks into the body
    expect(parsed.droppedMedia).toBe(0);
  });

  it("full visual answer: charts, new image slot, cover brief and TikTok reel in one paste", async () => {
    const { fromMarkdown: parse, toMarkdown: back } = await import("./markdown");
    const answer = [
      "```text",
      "# Millonarios vence a Santa Fe y es líder",
      "", "**Entradilla:** Ganó 2-1 el clásico.", "",
      "Millonarios venció 2-1 a Santa Fe en El Campín.", "",
      ":::clave Lo que debes saber", "Ganó 2-1", "Es líder", ":::", "",
      ":::comparativa Millonarios vs Santa Fe", "Puntos | 45 | 42", "Goles a favor | 40 | 44", ":::", "",
      ":::barras Goleadores", "Castro | 12", "Ruiz | 9", "Fuente: Dimayor", ":::", "",
      "[IMAGEN NUEVA: hinchas azules con bengalas | NOCHE AZUL]", "",
      "## Qué viene", "", "Juega el domingo ante Junior.", "",
      "=== SEO ===", "Palabra clave: Millonarios Santa Fe", "Slug: millonarios santa fe",
      "=== PORTADA ===", "Escena: estadio azul de noche con humo", "Texto en imagen: CLÁSICO AZUL",
      "=== REEL ===", "1: El clásico fue azul", "2: Millonarios ganó 2-1", "3: GRÁFICO 2", "4. 45 puntos y líder", "5: [GRÁFICO 9]",
      "Pie: Millonarios manda en Bogotá 🔵", "#Millonarios #LigaBetPlay",
      "```",
    ].join("\n");
    const parsed = parse(answer, []);
    expect(parsed.visuals).toBe(3);
    expect(parsed.newImages).toBe(1);
    expect(parsed.blocks.map((b) => b.type)).toEqual(["paragraph", "raw", "raw", "raw", "image", "heading", "paragraph"]);
    const html = serialize(parsed.blocks);
    expect(html).toContain('class="nx-visual nx-comparativa"');
    expect(html).toContain("nx-win-a");                 // 45 > 42 highlights Millonarios
    expect(html).not.toContain('<span class="nx-v-title">Lo que debes saber</span>'); // no repeated label
    expect(html).toContain('style="width:100%;');         // top scorer fills the bar
    expect(html).toContain('<span class="nx-prov nx-prov-fuente">Fuente</span>Dimayor');
    expect(html).not.toContain(":::");
    expect(html).not.toContain("NOCHE AZUL");            // an empty image slot is never published
    const image = parsed.blocks[4] as Extract<(typeof parsed.blocks)[number], { type: "image" }>;
    expect(image.brief).toBe("hinchas azules con bengalas | NOCHE AZUL");
    expect(parsed.seo.slug).toBe("millonarios-santa-fe");
    expect(parsed.cover).toEqual({ scene: "estadio azul de noche con humo", text: "CLÁSICO AZUL" });
    expect(parsed.reel).toEqual({
      slides: [{ text: "El clásico fue azul" }, { text: "Millonarios ganó 2-1" }, { text: "", chart: expect.stringMatching(/^:::comparativa Millonarios vs Santa Fe/) }, { text: "45 puntos y líder" }],
      caption: "Millonarios manda en Bogotá 🔵 #Millonarios #LigaBetPlay",
    });
    // Round trip: charts go back to ChatGPT as the same ::: text.
    const again = back("T", "", parseHtml(html));
    expect(again).toContain(":::comparativa Millonarios vs Santa Fe\nPuntos | 45 | 42\nGoles a favor | 40 | 44\n:::");
    expect(again).toContain("Fuente: Dimayor");
    expect(again).not.toContain("[IMAGEN");
  });

  it("flags unusable fences for the editor (never silently lost) and never leaks the ::: syntax", async () => {
    const { fromMarkdown: parse } = await import("./markdown");
    const parsed = parse(["Texto.", "", ":::barras Vacío", "sin separador", ":::", "", "Fin."].join("\n"), []);
    expect(parsed.visuals).toBe(0);
    const html = serialize(parsed.blocks);
    expect(html).not.toContain(":::");
    expect(html).toContain("<p>Texto.</p><p>[VERIFICAR: NEXUS no pudo leer el gráfico «barras Vacío»");
    expect(html).toContain("sin separador]</p><p>Fin.</p></article>");
  });
});

describe("visuals from the AI answer are never lost", () => {
  it("reads a player card written as «Dato: valor» (how ChatGPT often writes it)", async () => {
    const { fromMarkdown } = await import("./markdown");
    const r = fromMarkdown("# T\n\nUno.\n\n:::ficha Duván Vergara\nPosición: Extremo\nClub: Racing Club\nEdad: 28 años\nGoles: 8\nFuente: ESPN\n:::\n\nDos.", []);
    expect(r.visuals).toBe(1);
    const html = (r.blocks.find((b) => b.type === "raw") as { html: string }).html;
    expect(html).toContain("nx-fc-hero");
    expect(html).toContain("<b>Vergara</b>");
    expect(html).toContain("Racing Club");
  });
  it("keeps an unreadable visual as a [VERIFICAR] line instead of dropping it", async () => {
    const { fromMarkdown } = await import("./markdown");
    const r = fromMarkdown("# T\n\nUno.\n\n:::marcador\nsin datos que sirvan\n:::\n\nDos.", []);
    const text = r.blocks.map((b) => ("html" in b ? (b as { html: string }).html : "")).join(" ");
    expect(text).toContain("[VERIFICAR: NEXUS no pudo leer el gráfico «marcador»");
    expect(text).toContain("sin datos que sirvan");
  });
});
