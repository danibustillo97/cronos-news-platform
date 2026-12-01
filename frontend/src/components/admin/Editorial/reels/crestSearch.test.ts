import { describe, expect, it } from "vitest";
import sample from "@/lib/visual-engine/fixtures/teams.sample.json";
import { TeamDirectory, type Team } from "@/lib/visual-engine/teams";
import { searchTeams } from "./crestSearch";

describe("crest search", () => {
  it("finds teams by any word of their name or city, best match first", () => {
    const dir = new TeamDirectory(sample as Team[]);
    expect(searchTeams(dir, "millo")[0]?.name).toBe("Millonarios");
    expect(searchTeams(dir, "atletico nacional")[0]?.name).toBe("Atlético Nacional");
    expect(searchTeams(dir, "")).toEqual([]);
    expect(searchTeams(null, "junior")).toEqual([]);
  });
});
