// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { writeFileSync } from "fs";
import { buildReelPrompt } from "./reelPrompt";
import { parseReelScript } from "./markdown";

const FICHA = ":::ficha Duván Vergara\nPosición | Extremo\nClub | Racing Club\nGoles | 9\nAsistencias | 7\nFuente: ESPN\n:::";
const CRONO = ":::cronologia El rumor\n18 de noviembre de 2026 | TyC Sports publica el interés\n30 de noviembre de 2026 | Char habla\nFuente: TyC\n:::";

describe("reel prompt", () => {
  it("briefs a transfer rumour around the player, with the article's charts by number", () => {
    const p = buildReelPrompt({
      title: "Junior de Barranquilla: Char Junior habló sobre Duván Vergara", excerpt: "El dirigente se refirió a la posibilidad de incorporar al extremo.",
      paragraphs: ["Char Junior habló sobre el posible fichaje durante la presentación de los abonos.", "Vergara tiene contrato con Racing hasta diciembre de 2028."],
      charts: [FICHA, CRONO], today: "martes 1 de diciembre de 2026", protagonist: "Duván Vergara",
    });
    if (process.env.OUT) writeFileSync(process.env.OUT, p);
    expect(p).toContain("Mercado de fichajes");
    expect(p).toContain("Protagonista: Duván Vergara");
    expect(p).toContain("1. Ficha");
    expect(p).toContain("2. Cronología");
    expect(p).toContain("PROHIBIDO abrir con: una cita de un dirigente");
    expect(p).toContain("Puntuación = respiración");
  });

  it("reads the pasted answer back: charts by number, caption and hashtags", () => {
    const answer = "```text\n1: 9 goles y 7 asistencias: eso trae Vergara si vuelve.\n2: Junior lo quiere, y Char lo dijo en público.\n3: GRÁFICO 1: Nueve goles en 31 partidos con Racing.\n4: GRÁFICO 7: no existe.\n5: ¿Llega en enero: A, sí, o B, no?\nPie: Vergara suena en Junior.\nHashtags: #Junior #Vergara\n```";
    const reel = parseReelScript(answer, [FICHA, CRONO])!;
    expect(reel.slides.map((s) => (s.chart ? "chart" : s.text.slice(0, 5)))).toEqual(["9 gol", "Junio", "chart", "¿Lleg"]);
    expect(reel.slides[2].text).toBe("Nueve goles en 31 partidos con Racing.");
    expect(reel.caption).toBe("Vergara suena en Junior. #Junior #Vergara");
  });
});
