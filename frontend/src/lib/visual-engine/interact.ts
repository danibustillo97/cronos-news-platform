// NEXUS reader layer: makes published visuals explorable in place.
//
// Progressive enhancement only. The HTML already holds every state (all
// readouts, all scores, the hidden controls); this layer toggles `hidden`,
// classes, ARIA and inline order/width — it never creates or removes nodes,
// so it is safe on markup React rendered (html-react-parser) and the
// article reads fully without it. Loaded lazily after the article paints.

import { compareRows, perGameRows, visualFromSource, numberOf, fmt, type Visual, type VisualKind } from "./index";

type Cleanup = () => void;
type Enhancer = (fig: HTMLElement, v: Visual) => Cleanup | void;

const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function on<K extends keyof HTMLElementEventMap>(el: Element, type: K, fn: (e: HTMLElementEventMap[K]) => void, list: Cleanup[]): void {
  el.addEventListener(type, fn as EventListener);
  list.push(() => el.removeEventListener(type, fn as EventListener));
}

function all<T extends Element = HTMLElement>(root: Element, sel: string): T[] {
  return Array.from(root.querySelectorAll<T>(sel) as unknown as T[]);
}

/** Show the one [data-nx-i=key] child of `box`, hide the rest. */
function showState(box: Element | null, key: string): void {
  if (!box) return;
  for (const el of all(box, ":scope > [data-nx-i]")) el.hidden = el.dataset.nxI !== key;
}

function revealControls(fig: HTMLElement): void {
  for (const c of all(fig, ".nx-ctl")) c.hidden = false;
}

function press(group: Element, active: HTMLElement): void {
  for (const b of all(group, "button")) b.setAttribute("aria-pressed", String(b === active));
}

// ── Kinds ──────────────────────────────────────────────────────────────────

const comparativa: Enhancer = (fig, v) => {
  const pg = perGameRows(v);
  const ctl = fig.querySelector(".nx-ctl");
  if (!pg || !ctl) return;
  revealControls(fig);
  const totals = compareRows(v);
  const rows = all(fig, ".nx-cmp-row");
  const note = ctl.querySelector<HTMLElement>(".nx-ctl-note");
  const apply = (mode: "total" | "pp") => {
    rows.forEach((row, i) => {
      const t = totals[i];
      const r = mode === "pp" ? pg.find((p) => p.label === t.label) : t;
      row.classList.toggle("nx-dim", !r);
      const use = r ?? t;
      row.classList.toggle("nx-win-a", use.winner === "a");
      row.classList.toggle("nx-win-b", use.winner === "b");
      const a = row.querySelector(".nx-cmp-a");
      const b = row.querySelector(".nx-cmp-b");
      // Text-only swaps inside leaf spans (no node changes).
      if (a?.firstChild) a.firstChild.nodeValue = use.a;
      if (b?.firstChild) b.firstChild.nodeValue = use.b;
      const fa = row.querySelector<HTMLElement>(".nx-cmp-fill-a");
      const fb = row.querySelector<HTMLElement>(".nx-cmp-fill-b");
      if (fa) fa.style.width = `${use.share}%`;
      if (fb) fb.style.width = `${100 - use.share}%`;
    });
    if (note) note.hidden = mode !== "pp";
    fig.classList.toggle("nx-calc", mode === "pp");
  };
  const list: Cleanup[] = [];
  for (const btn of all(ctl, "button")) on(btn, "click", () => { press(ctl, btn); apply(btn.dataset.nxMode === "pp" ? "pp" : "total"); }, list);
  return () => list.forEach((f) => f());
};

const barras: Enhancer = (fig) => {
  const bars = all(fig, ".nx-bar");
  const values = bars.map((b) => numberOf(b.querySelector(".nx-bar-value")?.textContent ?? "") ?? 0);
  const max = Math.max(...values);
  const list: Cleanup[] = [];
  bars.forEach((bar, i) => {
    const gap = max - values[i];
    bar.dataset.gap = gap === 0 ? "Líder" : `−${fmt(gap)} del líder`;
    bar.tabIndex = 0;
    bar.setAttribute("role", "button");
    bar.setAttribute("aria-label", `${bar.querySelector(".nx-bar-label")?.textContent}: ${bar.querySelector(".nx-bar-value")?.textContent}. ${bar.dataset.gap}`);
    const select = () => { for (const b of bars) b.classList.toggle("nx-sel", b === bar && !bar.classList.contains("nx-sel")); };
    on(bar, "click", select, list);
    on(bar, "keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(); } }, list);
  });
  return () => list.forEach((f) => f());
};

const tabla: Enhancer = (fig) => {
  const head = fig.querySelector(".nx-tb-head");
  if (!head) return;
  const rows = all(fig, ".nx-tb-row:not(.nx-tb-head)");
  const cells = all(head, "span");
  const list: Cleanup[] = [];
  let state: { col: number; dir: 1 | -1 } | null = null;
  const sortBy = (col: number) => {
    const dir: 1 | -1 = state?.col === col ? (state.dir === 1 ? -1 : 1) : (col <= 1 ? 1 : -1);
    state = { col, dir };
    const keyed = rows.map((row, i) => {
      const text = row.children[col]?.textContent ?? "";
      return { row, i, n: numberOf(text), text };
    });
    keyed.sort((a, b) => (a.n !== null && b.n !== null ? (a.n - b.n) * dir : a.text.localeCompare(b.text, "es") * dir) || a.i - b.i);
    keyed.forEach((k, pos) => { k.row.style.order = String(pos + 1); });
    cells.forEach((c, i) => c.setAttribute("aria-sort", i === col ? (dir === 1 ? "ascending" : "descending") : "none"));
  };
  (head as HTMLElement).style.order = "0";
  fig.classList.add("nx-sortable");
  cells.forEach((cell, col) => {
    cell.tabIndex = 0;
    cell.setAttribute("role", "button");
    cell.title = "Ordenar";
    on(cell, "click", () => sortBy(col), list);
    on(cell, "keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sortBy(col); } }, list);
  });
  return () => list.forEach((f) => f());
};

const cronologia: Enhancer = (fig) => {
  const items = all(fig, "ol.nx-timeline > li");
  if (reduced() || typeof IntersectionObserver === "undefined") return;
  fig.classList.add("nx-progressive");
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add("nx-on"); io.unobserve(e.target); }
  }, { rootMargin: "0px 0px -35% 0px" });
  items.forEach((li) => io.observe(li));
  return () => io.disconnect();
};

const evolucion: Enhancer = (fig) => {
  const box = fig.querySelector<HTMLElement>(".nx-ev");
  if (!box) return;
  const read = box.querySelector(".nx-ev-read");
  const dots = all(box, ".nx-ev-dot");
  const n = Number(box.dataset.n) || 0;
  const list: Cleanup[] = [];
  const focus = (i: number) => {
    showState(read, String(i));
    for (const d of dots) d.classList.toggle("nx-on", d.dataset.nxI === String(i));
  };
  for (const col of all(box, ".nx-ev-col")) {
    const i = Number(col.dataset.nxI);
    on(col, "pointerenter", () => focus(i), list);
    on(col, "focus", () => focus(i), list);
    on(col, "click", () => focus(i), list);
  }
  on(box.querySelector(".nx-ev-plot")!, "pointerleave", () => focus(n - 1), list);
  const legend = box.querySelector(".nx-legend");
  if (legend) {
    const keys = all(legend, "button");
    for (const key of keys) on(key, "click", () => {
      const s = key.dataset.nxSeries!;
      const turningOff = key.getAttribute("aria-pressed") === "true";
      if (turningOff && keys.filter((k) => k.getAttribute("aria-pressed") === "true").length === 1) return; // keep one
      key.setAttribute("aria-pressed", String(!turningOff));
      box.classList.toggle(`nx-off-${s}`, turningOff);
    }, list);
  }
  return () => list.forEach((f) => f());
};

const flujo: Enhancer = (fig) => {
  const box = fig.querySelector<HTMLElement>(".nx-fl");
  if (!box) return;
  const score = box.querySelector(".nx-fl-score");
  const cursor = box.querySelector<HTMLElement>(".nx-fl-cursor");
  const marks = all(box, ".nx-fl-ev");
  const items = all(box, ".nx-fl-list > li");
  const list: Cleanup[] = [];
  let current: string | null = null;
  const select = (key: string | null) => {
    current = key;
    showState(score, key ?? "final");
    for (const el of [...marks, ...items]) el.classList.toggle("nx-on", el.dataset.nxI === key);
    box.classList.toggle("nx-scrub", key !== null);
    const mark = marks.find((m) => m.dataset.nxI === key);
    if (cursor) { cursor.hidden = !mark; if (mark) cursor.style.left = mark.style.left; }
  };
  for (const el of [...marks, ...items]) {
    if (el.tagName === "LI") { el.tabIndex = 0; el.setAttribute("role", "button"); }
    const pick = () => select(current === el.dataset.nxI ? null : el.dataset.nxI ?? null);
    on(el, "click", pick, list);
    if (el.tagName === "LI") on(el, "keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } }, list);
  }
  return () => list.forEach((f) => f());
};

const campo: Enhancer = (fig) => {
  const pitch = fig.querySelector<HTMLElement>(".nx-pitch");
  if (!pitch) return;
  const read = fig.querySelector(".nx-pitch-read");
  const points = all(pitch, ".nx-pt");
  const list: Cleanup[] = [];
  let current: string | null = null;
  for (const p of points) on(p, "click", () => {
    current = current === p.dataset.nxI ? null : p.dataset.nxI ?? null;
    showState(read, current ?? "all");
    for (const q of points) q.classList.toggle("nx-on", q.dataset.nxI === current);
  }, list);
  const ctl = fig.querySelector(".nx-ctl");
  if (ctl) {
    revealControls(fig);
    const note = ctl.querySelector<HTMLElement>(".nx-ctl-note");
    for (const btn of all(ctl, "button")) on(btn, "click", () => {
      press(ctl, btn);
      pitch.dataset.view = btn.dataset.nxView ?? "puntos";
      if (note) note.hidden = pitch.dataset.view !== "zonas";
    }, list);
  }
  return () => list.forEach((f) => f());
};

const distribucion: Enhancer = (fig) => {
  const box = fig.querySelector<HTMLElement>(".nx-dist");
  if (!box) return;
  const parts = all(box, "[data-nx-i]");
  const list: Cleanup[] = [];
  const hl = (key: string | null) => {
    box.classList.toggle("nx-hl", key !== null);
    for (const p of parts) p.classList.toggle("nx-on", p.dataset.nxI === key);
  };
  for (const p of parts) {
    on(p, "pointerenter", () => hl(p.dataset.nxI ?? null), list);
    on(p, "pointerleave", () => hl(null), list);
    on(p, "focus", () => hl(p.dataset.nxI ?? null), list);
    on(p, "blur", () => hl(null), list);
    on(p, "click", () => hl(p.classList.contains("nx-on") ? null : p.dataset.nxI ?? null), list);
  }
  return () => list.forEach((f) => f());
};

/** radar: the legend shows/hides each player's shape (one always stays). */
const radar: Enhancer = (fig) => {
  const box = fig.querySelector<HTMLElement>(".nx-rd");
  const legend = box?.querySelector(".nx-legend");
  if (!box || !legend) return;
  const keys = all(legend, "button");
  if (keys.length < 2) return;
  const list: Cleanup[] = [];
  for (const key of keys) on(key, "click", () => {
    const s = key.dataset.nxSeries!;
    const turningOff = key.getAttribute("aria-pressed") === "true";
    if (turningOff && keys.filter((k) => k.getAttribute("aria-pressed") === "true").length === 1) return;
    key.setAttribute("aria-pressed", String(!turningOff));
    box.classList.toggle(`nx-off-${s}`, turningOff);
  }, list);
  return () => list.forEach((f) => f());
};

/** trivia: the answer hides until the reader picks; then right/wrong is shown once. */
const trivia: Enhancer = (fig) => {
  const box = fig.querySelector<HTMLElement>(".nx-quiz");
  if (!box) return;
  const opts = all<HTMLButtonElement>(box, ".nx-quiz-opt");
  box.classList.add("nx-quiz-live");
  const list: Cleanup[] = [];
  for (const opt of opts) on(opt, "click", () => {
    if (box.classList.contains("nx-quiz-done")) return;
    const ok = opt.dataset.nxOk === "1";
    box.classList.add("nx-quiz-done", ok ? "nx-quiz-win" : "nx-quiz-miss");
    opt.classList.add("nx-picked");
    for (const o of opts) { o.setAttribute("aria-disabled", "true"); if (o.dataset.nxOk === "1") o.classList.add("nx-right"); else if (o === opt) o.classList.add("nx-wrong"); }
  }, list);
  return () => {
    list.forEach((f) => f());
    box.classList.remove("nx-quiz-live", "nx-quiz-done", "nx-quiz-win", "nx-quiz-miss");
    for (const o of opts) { o.classList.remove("nx-picked", "nx-right", "nx-wrong"); o.removeAttribute("aria-disabled"); }
  };
};

/** xg: scrub the race; the readout shows that shot and the running xG. */
const xg: Enhancer = (fig) => {
  const box = fig.querySelector<HTMLElement>(".nx-xg");
  if (!box) return;
  const read = box.querySelector(".nx-xg-read");
  const shots = all(box, ".nx-xg-shot");
  const list: Cleanup[] = [];
  const focus = (key: string) => {
    showState(read, key);
    for (const s of shots) s.classList.toggle("nx-on", s.dataset.nxI === key);
    box.classList.toggle("nx-scrub", key !== "final");
  };
  for (const col of all(box, ".nx-xg-col")) {
    const key = col.dataset.nxI ?? "final";
    on(col, "pointerenter", () => focus(key), list);
    on(col, "focus", () => focus(key), list);
    on(col, "click", () => focus(key), list);
  }
  const plot = box.querySelector(".nx-xg-plot");
  if (plot) on(plot, "pointerleave", () => focus("final"), list);
  return () => list.forEach((f) => f());
};

/** dispersion: tap a point to read it; the rest dim. */
const dispersion: Enhancer = (fig) => {
  const box = fig.querySelector<HTMLElement>(".nx-sc");
  if (!box) return;
  const read = box.querySelector(".nx-sc-read");
  const points = all(box, ".nx-sc-pt");
  const list: Cleanup[] = [];
  let current: string | null = null;
  const select = (key: string | null) => {
    current = key;
    showState(read, key ?? "all");
    box.classList.toggle("nx-hl", key !== null);
    for (const p of points) p.classList.toggle("nx-on", p.dataset.nxI === key);
  };
  for (const p of points) {
    on(p, "click", () => select(current === p.dataset.nxI ? null : p.dataset.nxI ?? null), list);
    on(p, "pointerenter", () => { if (current === null) { showState(read, p.dataset.nxI ?? "all"); p.classList.add("nx-on"); } }, list);
    on(p, "pointerleave", () => { if (current === null) { showState(read, "all"); p.classList.remove("nx-on"); } }, list);
  }
  return () => list.forEach((f) => f());
};

// ── itinerario: live countdown to the next kick-off, in the reader's own time zone too ──
const itinerario: Enhancer = (fig) => {
  const box = fig.querySelector<HTMLElement>(".nx-it-count");
  if (!box) return;
  const times = (box.dataset.nxKickoffs ?? "").split(",").map((t) => (t ? Number(t) : null));
  const labels = (box.dataset.nxLabels ?? "").split("|");
  const units = box.querySelector<HTMLElement>(".nx-it-units");
  const local = box.querySelector<HTMLElement>(".nx-it-local");
  const k = box.querySelector<HTMLElement>(".nx-it-count-k");
  const cells = units ? Array.from(units.querySelectorAll("b")) : [];
  const MATCH_MS = 2 * 3600_000;
  const tick = () => {
    const now = Date.now();
    const i = times.findIndex((t) => t !== null && t + MATCH_MS > now);
    if (i < 0) { box.classList.add("nx-it-done"); if (units) units.hidden = true; if (k) k.textContent = "Serie terminada"; return; }
    const at = times[i]!;
    if (k) k.textContent = labels[i] ?? "";
    if (at <= now) { box.classList.add("nx-it-live"); if (units) units.hidden = true; if (k) k.textContent = `${labels[i] ?? ""} · en juego`; return; }
    box.classList.remove("nx-it-live");
    if (units) units.hidden = false;
    let left = Math.floor((at - now) / 1000);
    const parts = [Math.floor(left / 86400), Math.floor((left %= 86400) / 3600), Math.floor((left %= 3600) / 60), left % 60];
    cells.forEach((c, j) => { c.textContent = String(parts[j]).padStart(2, "0"); });
    // The reader is not in Colombia: show the kick-off in their time.
    if (local && new Date(at).getTimezoneOffset() !== 300) {
      local.hidden = false;
      local.textContent = `Tu hora: ${new Date(at).toLocaleString("es", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })}`;
    }
  };
  tick();
  const id = window.setInterval(tick, 1000);
  return () => window.clearInterval(id);
};

const ENHANCERS: Partial<Record<VisualKind, Enhancer>> = { itinerario, comparativa, barras, tabla, cronologia, evolucion, flujo, campo, distribucion, radar, trivia, xg, dispersion };

// ── Motion: play when the reader gets there ────────────────────────────────

/** Leaf numbers that count up when their visual comes into view. */
const COUNTERS = ".nx-stat-value, .nx-hero-value, .nx-sb-goals, .nx-bar-value, .nx-fc-v, .nx-pr-p, .nx-xg-big b, .nx-pc-num, .nx-pg-now b, .nx-dist-val";
const NUMBER = /-?\d+(?:[.,]\d+)?/;

function countUp(fig: HTMLElement): Cleanup {
  const frames: number[] = [];
  for (const el of all(fig, COUNTERS)) {
    const node = el.firstChild;
    if (!node || node.nodeType !== 3) continue;
    const text = node.nodeValue ?? "";
    // Thousands ("1.200") and scores ("3-1") stay as written.
    if (/\d[.,]\d{3}\b/.test(text) || /\d\s*[-–]\s*\d/.test(text)) continue;
    const m = text.match(NUMBER);
    if (!m || m.index === undefined) continue;
    const sep = m[0].includes(",") ? "," : ".";
    const decimals = m[0].split(/[.,]/)[1]?.length ?? 0;
    const target = Number(m[0].replace(",", "."));
    if (!Number.isFinite(target) || target === 0) continue;
    const before = text.slice(0, m.index);
    const after = text.slice(m.index + m[0].length);
    const show = (n: number) => { node.nodeValue = before + n.toFixed(decimals).replace(".", sep) + after; };
    const t0 = performance.now();
    const dur = 900;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / dur);
      show(target * (1 - (1 - k) ** 3));
      if (k < 1) frames.push(requestAnimationFrame(tick));
      else node.nodeValue = text;
    };
    show(0);
    frames.push(requestAnimationFrame(tick));
  }
  return () => frames.forEach((f) => cancelAnimationFrame(f));
}

/**
 * Visuals below the fold wait (CSS: `.nx-wait` drops their animations) and
 * play the moment they enter the screen, numbers counting up. Visuals already
 * on screen keep the animation they started with the page.
 */
function playOnView(figs: HTMLElement[]): Cleanup {
  if (reduced() || typeof IntersectionObserver === "undefined" || typeof window === "undefined") return () => {};
  const stops: Cleanup[] = [];
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const fig = e.target as HTMLElement;
      io.unobserve(fig);
      fig.classList.remove("nx-wait");
      stops.push(countUp(fig));
    }
  }, { rootMargin: "0px 0px -12% 0px" });
  for (const fig of figs) {
    if (fig.getBoundingClientRect().top < window.innerHeight * 0.88) continue;
    fig.classList.add("nx-wait");
    io.observe(fig);
  }
  return () => { io.disconnect(); stops.forEach((f) => f()); for (const fig of figs) fig.classList.remove("nx-wait"); };
}

/** Enhance every visual under `root`; returns a cleanup. Idempotent per figure. */
export function enhanceVisuals(root: ParentNode): Cleanup {
  const cleanups: Cleanup[] = [];
  const fresh: HTMLElement[] = [];
  for (const fig of all<HTMLElement>(root as Element, "figure.nx-visual[data-nx-visual]")) {
    if (fig.dataset.nxLive) continue;
    fresh.push(fig);
    let source: string;
    try { source = decodeURIComponent(fig.dataset.nxVisual ?? ""); } catch { continue; }
    const v = visualFromSource(source);
    if (!v) continue;
    const enhancer = ENHANCERS[v.kind];
    fig.dataset.nxLive = "1";
    const done = enhancer?.(fig, v);
    cleanups.push(() => { done?.(); delete fig.dataset.nxLive; });
  }
  cleanups.push(playOnView(fresh));
  return () => cleanups.forEach((f) => f());
}
