import { describe, expect, it } from "vitest";
import { moodFor } from "./reelMusic";

describe("reel music mood", () => {
  it("follows the story", () => {
    expect(moodFor("Millonarios vence a Santa Fe y es líder")).toBe("epica");
    expect(moodFor("Junior, campeón de la Liga BetPlay")).toBe("epica");
    expect(moodFor("Luis Díaz, baja por lesión tres semanas")).toBe("drama");
    expect(moodFor("Nacional cae en casa y queda eliminado")).toBe("drama");
    expect(moodFor("Polémica por el VAR en el clásico")).toBe("tension");
    expect(moodFor("América vs. Cali: hora y dónde ver")).toBe("tension");
    expect(moodFor("Caravana de hinchas para recibir al equipo")).toBe("fiesta");
    expect(moodFor("Junior anuncia su nuevo director deportivo")).toBe("noticia");
  });
});
