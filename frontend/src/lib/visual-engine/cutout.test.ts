import { describe, expect, it } from "vitest";
import { cutout, hasTransparency, opaqueBox } from "./cutout";

/** A 60×80 "photo": white backdrop, a red/white striped shirt touching the left edge. */
function photo(): Uint8ClampedArray {
  const w = 60; const h = 80;
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const i = (y * w + x) * 4;
    const player = x < 40 && y > 20;
    const stripe = player && Math.floor(x / 5) % 2 === 0;
    // A real photo always has an outline where the player meets the backdrop (edge shading).
    const outline = player && (y === 21 || x === 39);
    const [r, g, b] = !player ? [252, 252, 252] : outline ? [120, 110, 115] : stripe ? [200, 16, 46] : (x % 3 === 0 ? [236, 236, 238] : [244, 243, 245]);
    d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
  }
  return d;
}

describe("player cutout", () => {
  it("removes the backdrop and keeps the shirt's white stripes", () => {
    const d = photo();
    expect(hasTransparency(d, 60, 80)).toBe(false);
    const removed = cutout(d, 60, 80);
    expect(removed).toBeGreaterThan(0.4);
    const alpha = (x: number, y: number) => d[(y * 60 + x) * 4 + 3];
    expect(alpha(55, 5)).toBe(0);      // backdrop
    expect(alpha(20, 60)).toBe(255);   // red stripe
    expect(alpha(7, 60)).toBeGreaterThan(200); // white stripe inside the outline
    expect(opaqueBox(d, 60, 80).x).toBe(0);
  });
});
