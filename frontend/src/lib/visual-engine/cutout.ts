// Player cutout: removes a studio background (white, grey, the fake
// "transparent" checkerboard, a flat colour) from a player photo so the ficha
// can stand the player over the team colours. No model, no dependency: the
// background is learned from the image border and flooded inward from the
// edges, stopping at the player's outline — so the white stripes of a Junior
// shirt stay (they are inside the outline), only the backdrop goes.
//
// Works on RGBA pixels (ImageData.data) so it is testable without a canvas.

/** True when the image already has a real transparent background. */
export function hasTransparency(data: Uint8ClampedArray, w: number, h: number): boolean {
  let clear = 0;
  let n = 0;
  const check = (x: number, y: number) => { n += 1; if (data[(y * w + x) * 4 + 3] < 200) clear += 1; };
  for (let x = 0; x < w; x += 4) { check(x, 0); check(x, h - 1); }
  for (let y = 0; y < h; y += 4) { check(0, y); check(w - 1, y); }
  return clear / Math.max(1, n) > 0.3;
}

type RGB = [number, number, number];

/** The backdrop colours: the dominant colours of the image border (a checkerboard has two). */
export function borderPalette(data: Uint8ClampedArray, w: number, h: number): RGB[] {
  const buckets = new Map<number, { n: number; sum: RGB }>();
  const add = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    const r = data[i]; const g = data[i + 1]; const b = data[i + 2];
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3); // 8-level steps: the two greys of a checkerboard stay apart
    const e = buckets.get(key) ?? { n: 0, sum: [0, 0, 0] as RGB };
    e.n += 1; e.sum[0] += r; e.sum[1] += g; e.sum[2] += b;
    buckets.set(key, e);
  };
  for (let x = 0; x < w; x += 1) { add(x, 0); add(x, 1); add(x, h - 1); }
  for (let y = 0; y < h; y += 1) { add(0, y); add(1, y); add(w - 1, y); add(w - 2, y); }
  const total = [...buckets.values()].reduce((s, e) => s + e.n, 0);
  const colours = [...buckets.values()].sort((a, b) => b.n - a.n).map((e) => ({ share: e.n / total, c: [e.sum[0] / e.n, e.sum[1] / e.n, e.sum[2] / e.n] as RGB }));
  const main = colours[0]?.c ?? [255, 255, 255];
  // Only tones close to the dominant backdrop colour (the two greys of a checkerboard): a shirt
  // or shorts touching the frame edge must never become "backdrop".
  return colours
    .filter((e, i) => i === 0 || (e.share > 0.015 && Math.hypot(e.c[0] - main[0], e.c[1] - main[1], e.c[2] - main[2]) < 40))
    .slice(0, 4)
    .map((e) => e.c);
}

export interface CutoutOptions {
  /** Max colour distance to the backdrop for a pixel to count as background. */
  tolerance?: number;
  /** Max colour jump between neighbours the flood may cross (the outline stops it). */
  edge?: number;
  /** Filled with what the cutout learned (palette, checker square), for diagnostics. */
  debug?: Record<string, unknown>;
}

/**
 * Makes the backdrop transparent in place (alpha 0), softens the outline and
 * removes the backdrop's tint from semi-transparent edge pixels.
 * Returns the share of the image that was background (0–1).
 */
export function cutout(data: Uint8ClampedArray, w: number, h: number, opts: CutoutOptions = {}): number {
  const tol = opts.tolerance ?? 20;
  const edge = opts.edge ?? 26;
  const palette = borderPalette(data, w, h);
  const dist = new Float32Array(w * h);
  for (let p = 0; p < w * h; p += 1) {
    const i = p * 4;
    let best = 1e9;
    for (const [r, g, b] of palette) {
      const d = Math.hypot(data[i] - r, data[i + 1] - g, data[i + 2] - b);
      if (d < best) best = d;
    }
    dist[p] = best;
  }
  // Which backdrop tone each pixel is closest to (a fake-transparency checkerboard has two).
  const tone = new Int8Array(w * h).fill(-1);
  for (let p = 0; p < w * h; p += 1) {
    if (dist[p] >= tol) continue;
    const i = p * 4;
    let best = 1e9;
    palette.forEach(([r, g, b], k) => {
      const d = Math.hypot(data[i] - r, data[i + 1] - g, data[i + 2] - b);
      if (d < best) { best = d; tone[p] = k; }
    });
  }
  const checker = palette.length >= 2 && Math.hypot(palette[0][0] - palette[1][0], palette[0][1] - palette[1][1], palette[0][2] - palette[1][2]) > 4;
  // Square size of the checkerboard, read from the runs of each tone along the border.
  let square = 0;
  if (checker) {
    const runs: number[] = [];
    const scan = (get: (i: number) => number, n: number) => {
      let run = 1;
      for (let i = 1; i < n; i += 1) {
        const t = get(i);
        if (t >= 0 && t === get(i - 1)) run += 1;
        else { if (run >= 3 && run <= 80) runs.push(run); run = 1; }
      }
    };
    scan((x) => tone[x], w);
    scan((y) => tone[y * w], h);
    runs.sort((x, y) => x - y);
    square = runs.length > 6 ? runs[Math.floor(runs.length / 2)] : 0;
  }
  /**
   * Backdrop texture around p. A checkerboard is REGULAR: one square over, the
   * tone flips; two squares over, it's back. Shirt fabric has both shades too,
   * but at random — it fails this test about half the time.
   */
  const backdropAt = (p: number): boolean => {
    if (!checker || !square) return true;
    const x = p % w;
    const y = (p - x) / w;
    let good = 0; let n = 0;
    for (let dy = -2; dy <= 2; dy += 1) for (let dx = -2; dx <= 2; dx += 1) {
      const sx = x + dx * Math.max(2, square >> 1); const sy = y + dy * Math.max(2, square >> 1);
      if (sx < 0 || sy < 0 || sx + 2 * square >= w || sy >= h) continue;
      const t0 = tone[sy * w + sx]; const t1 = tone[sy * w + sx + square]; const t2 = tone[sy * w + sx + 2 * square];
      if (t0 < 0 || t1 < 0 || t2 < 0) continue;
      n += 1;
      if (t0 !== t1 && t0 === t2) good += 1;
    }
    return n >= 6 && good / n >= 0.6;
  };
  if (opts.debug) Object.assign(opts.debug, { palette: palette.map((c) => c.map(Math.round)), checker, square });
  // Flood from the border pixels that show the backdrop.
  const bg = new Uint8Array(w * h);
  const stack: number[] = [];
  const seed = (p: number) => { if (!bg[p] && dist[p] < tol && backdropAt(p)) { bg[p] = 1; stack.push(p); } };
  // Only border stretches that reach a corner or run long are backdrop: a white sleeve cut by
  // the frame is a short stretch boxed in by the red stripes — it is the player.
  const seedRuns = (cells: number[]) => {
    let start = -1;
    const flush = (end: number) => {
      if (start < 0) return;
      const len = end - start;
      if (start === 0 || end === cells.length || len > cells.length * 0.25) for (let i = start; i < end; i += 1) seed(cells[i]);
      start = -1;
    };
    cells.forEach((p, i) => { if (dist[p] < tol) { if (start < 0) start = i; } else flush(i); });
    flush(cells.length);
  };
  seedRuns(Array.from({ length: w }, (_, x) => x));
  seedRuns(Array.from({ length: w }, (_, x) => (h - 1) * w + x));
  seedRuns(Array.from({ length: h }, (_, y) => y * w));
  seedRuns(Array.from({ length: h }, (_, y) => y * w + w - 1));
  const jump = (a: number, b: number) => Math.max(
    Math.abs(data[a * 4] - data[b * 4]), Math.abs(data[a * 4 + 1] - data[b * 4 + 1]), Math.abs(data[a * 4 + 2] - data[b * 4 + 2]),
  );
  while (stack.length) {
    const p = stack.pop()!;
    const x = p % w;
    const y = (p - x) / w;
    const next = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1];
    for (const q of next) {
      if (q < 0 || bg[q] || dist[q] >= tol) continue;
      if (jump(p, q) > edge && dist[q] > tol * 0.35) continue; // an outline: don't cross
      if (checker && (q % 3 === 0) && !backdropAt(q)) continue; // left the checkerboard: it's the player
      bg[q] = 1;
      stack.push(q);
    }
  }
  // Enclosed pockets of backdrop (between an arm and the head): they show the backdrop texture.
  const seen = new Uint8Array(w * h);
  for (let p0 = 0; p0 < w * h; p0 += 1) {
    if (bg[p0] || seen[p0] || dist[p0] >= tol) continue;
    const comp: number[] = [];
    const st = [p0];
    seen[p0] = 1;
    while (st.length) {
      const p = st.pop()!;
      comp.push(p);
      const x = p % w;
      const y = (p - x) / w;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1]) {
        if (q < 0 || seen[q] || bg[q] || dist[q] >= tol) continue;
        seen[q] = 1; st.push(q);
      }
    }
    if (comp.length < w * h * 0.0015) continue;
    // A pocket is backdrop when it is perfectly flat backdrop colour, or a regular checkerboard
    // (brightness flips one square over and comes back two squares over). Shirt fabric is neither.
    let flat = 0;
    for (let k = 0; k < comp.length; k += 7) if (dist[comp[k]] < tol * 0.25) flat += 1;
    const isFlat = flat / Math.ceil(comp.length / 7) > 0.7;
    if (isFlat || regularChecker(data, w, comp)) for (const p of comp) bg[p] = 1;
  }
  // Alpha: background out; the 1–2 px outline fades by how backdrop-like it is, with the tint removed.
  let cleared = 0;
  const [br, bgc, bb] = palette[0] ?? [255, 255, 255];
  for (let p = 0; p < w * h; p += 1) {
    const i = p * 4;
    if (bg[p]) { data[i + 3] = 0; cleared += 1; continue; }
    const x = p % w;
    const y = (p - x) / w;
    let nearBg = false;
    for (let dy = -2; dy <= 2 && !nearBg; dy += 1) for (let dx = -2; dx <= 2; dx += 1) {
      const xx = x + dx; const yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < w && yy < h && bg[yy * w + xx]) { nearBg = true; break; }
    }
    if (!nearBg) continue;
    const a = Math.max(0.15, Math.min(1, dist[p] / (tol * 2.2)));
    data[i + 3] = Math.round(data[i + 3] * a);
    if (a < 1) {
      data[i] = Math.max(0, Math.min(255, (data[i] - (1 - a) * br) / a));
      data[i + 1] = Math.max(0, Math.min(255, (data[i + 1] - (1 - a) * bgc) / a));
      data[i + 2] = Math.max(0, Math.min(255, (data[i + 2] - (1 - a) * bb) / a));
    }
  }
  return cleared / (w * h);
}

const lum = (data: Uint8ClampedArray, p: number) => 0.299 * data[p * 4] + 0.587 * data[p * 4 + 1] + 0.114 * data[p * 4 + 2];

/** True when a region shows a fake-transparency checkerboard (any square size from 6 to 40 px). */
export function regularChecker(data: Uint8ClampedArray, w: number, comp: number[]): boolean {
  const inside = new Set(comp);
  const step = Math.max(1, Math.floor(comp.length / 600));
  let best = 0;
  for (let sq = 6; sq <= 40; sq += 2) {
    let good = 0; let n = 0;
    for (let k = 0; k < comp.length; k += step) {
      const p = comp[k];
      if ((p % w) + 2 * sq >= w || !inside.has(p + sq) || !inside.has(p + 2 * sq)) continue;
      n += 1;
      const a = lum(data, p); const b = lum(data, p + sq); const c = lum(data, p + 2 * sq);
      if (Math.abs(a - b) >= 4 && Math.abs(a - c) <= 3) good += 1;
    }
    if (n >= 30) best = Math.max(best, good / n);
  }
  return best >= 0.45;
}

/** Crops to the player (transparent margins out) with a little air on the sides. Returns the box. */
export function opaqueBox(data: Uint8ClampedArray, w: number, h: number): { x: number; y: number; w: number; h: number } {
  let x0 = w; let y0 = h; let x1 = -1; let y1 = -1;
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    if (data[(y * w + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) return { x: 0, y: 0, w, h };
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** Browser helper: a File/Blob photo -> a transparent PNG blob of the player (cropped). */
export async function cutoutBlob(file: Blob, maxSide = 1400, debug?: Record<string, unknown>): Promise<{ blob: Blob; removed: number; already: boolean }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  const already = hasTransparency(img.data, w, h);
  const removed = already ? 0 : cutout(img.data, w, h, { debug });
  const box = opaqueBox(img.data, w, h);
  const out = document.createElement("canvas");
  out.width = box.w; out.height = box.h;
  const octx = out.getContext("2d")!;
  ctx.putImageData(img, 0, 0);
  octx.drawImage(canvas, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
  const blob = await new Promise<Blob>((resolve, reject) => out.toBlob((b) => (b ? resolve(b) : reject(new Error("No se pudo crear el PNG"))), "image/png"));
  return { blob, removed, already };
}
