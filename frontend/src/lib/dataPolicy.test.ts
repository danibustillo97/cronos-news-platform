import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DATA_CONTROLLER, POLICY_VERSION, PURPOSES } from "./dataPolicy";
import { initials } from "@/components/fan/fanIdentity";

describe("data policy (Ley 1581)", () => {
  it("frontend and backend agree on the policy version readers authorize", () => {
    const backend = readFileSync(path.resolve(__dirname, "../../../backend/app/presentation/api/fan.py"), "utf8");
    expect(backend).toContain(`POLICY_VERSION = "${POLICY_VERSION}"`);
  });

  it("names the data controller with every contact the decree requires", () => {
    for (const field of ["name", "address", "email", "phone", "city"] as const) expect(DATA_CONTROLLER[field]).toBeTruthy();
  });

  it("required purposes are exactly the two the account needs; the rest are optional", () => {
    expect(Object.entries(PURPOSES).filter(([, p]) => p.required).map(([id]) => id)).toEqual(["cuenta", "fidelizacion"]);
  });

  it("FAN ID avatar initials", () => {
    expect(initials({ displayName: "Hincha Azul", username: "x" })).toBe("HA");
    expect(initials({ displayName: null, username: "tiburon_23" })).toBe("TI");
    expect(initials({ displayName: null, username: "juan_perez" })).toBe("JP");
  });
});
