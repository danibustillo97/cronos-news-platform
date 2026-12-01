// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import sample from "./fixtures/teams.sample.json";
import { dressVisuals, sideTones, teamTone, TeamDirectory, tooClose, type Team } from "./teams";
import { parseVisual, renderVisual } from "./index";

const dir = new TeamDirectory(sample as Team[]);
const contrast = (hex: string) => {
  const l = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((s) => (s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4));
  return 1.05 / (0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2] + 0.05);
};

describe("team directory", () => {
  it("finds the teams of a headline in order, with Spanish names and nicknames", () => {
    expect(dir.find("Millonarios venció 2-1 a Nacional en El Campín").map((t) => t.name)).toEqual(["Millonarios", "Atlético Nacional"]);
    expect(dir.find("El Barça golea al Atlético de Madrid").map((t) => t.name)).toEqual(["Barcelona", "Atlético Madrid"]);
    expect(dir.find("Brasil y la Selección Colombia empatan").map((t) => t.name)).toEqual(["Brazil", "Colombia"]);
  });

  it("prefers the big club on a name clash and ignores common words", () => {
    expect(dir.match("Barcelona")?.league).toBe("esp.1");
    expect(dir.match("Liverpool")?.league).toBe("eng.1");
    expect(dir.find("la copa en america del sur y el united kingdom")).toEqual([]);
  });

  it("matches the side names visuals use", () => {
    expect(dir.match("Junior")?.name).toBe("Atlético Junior");
    expect(dir.match("Inter de Milán")?.name).toBe("Internazionale");
    expect(dir.match("Real Madrid CF")?.name).toBe("Real Madrid");
    expect(dir.match("Equipo inventado")).toBeNull();
  });
});

describe("team colours", () => {
  it("never uses white and keeps text readable on white", () => {
    for (const t of sample as Team[]) {
      const tone = teamTone(t);
      if (!tone) continue;
      expect(contrast(tone.ink)).toBeGreaterThanOrEqual(4.5);
    }
    expect(teamTone(dir.match("Real Madrid")!)?.fill).toBe("#00529f");
  });

  it("separates two teams that share a colour", () => {
    const [a, b] = sideTones(dir.match("Liverpool"), dir.match("Arsenal"));
    expect(a && b && tooClose(a.fill, b.fill)).toBe(false);
  });
});

describe("dressing visuals", () => {
  it("puts both crests and team colours on a scoreboard", () => {
    const v = parseVisual("marcador", "Millonarios vs Nacional", ["Millonarios | 2", "Atlético Nacional | 1", "Fuente: Dimayor"])!;
    const root = document.createElement("div");
    root.innerHTML = renderVisual(v);
    expect(dressVisuals(root, dir)).toBe(1);
    const fig = root.querySelector<HTMLElement>("figure")!;
    expect(fig.dataset.nxCrests).toBe("ab");
    expect(fig.style.getPropertyValue("--nx-crest-a")).toContain("espncdn");
    expect(fig.style.getPropertyValue("--nx-a")).toBe("#0202db");
  });

  it("puts the official crest before every team named in a ranking, once", () => {
    const v = parseVisual("barras", "Puntos en la Liga", ["Millonarios | 45", "Atlético Nacional | 42", "Jugador A | 10", "Fuente: Dimayor"])!;
    const root = document.createElement("div");
    root.innerHTML = renderVisual(v);
    dressVisuals(root, dir);
    dressVisuals(root, dir); // idempotent
    const crests = [...root.querySelectorAll<HTMLImageElement>("figure img.nx-row-crest")];
    expect(crests.length).toBe(2);
    expect(crests.every((img) => img.src.includes("espncdn"))).toBe(true);
    expect(root.querySelector(".nx-sr img")).toBeNull(); // the screen-reader table stays text
  });

  it("leaves visuals without teams untouched", () => {
    const v = parseVisual("barras", "Goles en la temporada", ["Jugador A | 10", "Jugador B | 8", "Fuente: Opta"])!;
    const root = document.createElement("div");
    root.innerHTML = renderVisual(v);
    expect(dressVisuals(root, dir)).toBe(0);
    expect(root.querySelector<HTMLElement>("figure")!.dataset.nxCrests).toBeUndefined();
  });
});

describe("ficha poster", () => {
  it("reads photo, shirt number, club and position apart from the facts", async () => {
    const { fichaParts } = await import("./kinds/ficha");
    const v = parseVisual("ficha", "Duván Vergara", ["Foto | https://cdn.test/vergara.png", "Posición | Extremo", "Club | Junior", "Dorsal | #10", "Edad | 28 años", "Goles | 9", "Fuente: ESPN"])!;
    const p = fichaParts(v);
    expect(p.photo).toBe("https://cdn.test/vergara.png");
    expect(p.number).toBe("10");
    expect(p.club).toBe("Junior");
    expect(p.facts.map(([k]) => k)).toEqual(["Posición", "Club", "Edad"]);
    expect(p.stats).toEqual([["Goles", "9"]]);
    const html = renderVisual(v);
    expect(html).toContain('class="nx-fc-cut" src="https://cdn.test/vergara.png"');
    expect(html).toContain("<b>Vergara</b>");
    // A ficha wears its club's colours.
    const root = document.createElement("div");
    root.innerHTML = html;
    expect(dressVisuals(root, dir)).toBe(1);
  });
});

describe("player duel", () => {
  it("draws two player posters, keeps profile rows out of the stats and survives a photo round-trip", async () => {
    const { duelProfile, compareRows, withDuelPhoto, visualSource, visualFromSource } = await import("./index");
    const v = parseVisual("comparativa", "Duván Vergara vs Luis Díaz", ["Club | Junior | Bayern Múnich", "Posición | Extremo | Extremo", "Goles | 9 | 12", "Asistencias | 7 | 8", "Fuente: ESPN"])!;
    const duel = duelProfile(v)!;
    expect(duel[0]).toMatchObject({ name: "Duván Vergara", club: "Junior", position: "Extremo" });
    expect(compareRows(v).map((r) => r.label)).toEqual(["Goles", "Asistencias"]);
    const html = renderVisual(v);
    expect(html).toContain('class="nx-duel"');
    expect(html.match(/data-nx-player=/g)?.length).toBe(2);
    // Photo only for side A, through the fence text and back.
    const withA = withDuelPhoto(v, 1, "https://cdn.test/vergara.png");
    const again = visualFromSource(visualSource(withA))!;
    expect(duelProfile(again)![0].photo).toBe("https://cdn.test/vergara.png");
    expect(duelProfile(again)![1].photo).toBeNull();
    // Team duels stay as they were.
    expect(duelProfile(parseVisual("comparativa", "Junior vs Nacional", ["Puntos | 45 | 42"])!)).toBeNull();
  });
});
