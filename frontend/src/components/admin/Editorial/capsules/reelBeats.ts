// NEXUS beat producer: original reel music synthesised in the browser (Web
// Audio), produced like a modern sports edit instead of a pad loop:
// - a genre per mood: épica = hybrid trailer trap, tensión = drill with
//   sliding 808s, drama = cinematic piano + sub, noticia = breaking-news
//   pulse, fiesta = reggaetón dembow;
// - punch: layered kick with click, distorted 808, claps, hat rolls;
// - movement: sidechain pumping on every kick, filtered intro, risers before
//   and impacts on every scene change (`cues`), so the music hits with the cuts;
// - mastering: saturation + glue compressor + limiter.
// Every note is generated here: no samples, no third-party copyright.

import type { Intensity, MusicMood, MusicOptions } from "./reelMusic";

interface Genre {
  bpm: number;
  /** Root notes (MIDI) per bar and chord quality. */
  chords: [number, "m" | "M"][];
  kick: number[];          // 16th steps
  clap: number[];
  hat: number[];
  /** Steps where a hat roll (triplet/32nd burst) replaces the hat, last bar of 4. */
  rolls: number[];
  bass: { step: number; len: number; slide?: number }[]; // 808 notes (len in 16ths, slide in semitones)
  lead: "brass" | "pluck" | "piano" | "synth" | "none";
  leadSteps: number[];
  perc?: { steps: number[]; f: number; kind: "rim" | "tom" | "tick" | "conga" };
  drone?: boolean;
  swing?: number;
  halfTime?: boolean;
}

const GENRES: Record<MusicMood, Genre> = {
  epica: {
    bpm: 140, halfTime: true, chords: [[45, "m"], [41, "M"], [48, "M"], [43, "M"]],
    kick: [0, 3, 10], clap: [8], hat: [0, 2, 4, 6, 8, 10, 12, 14], rolls: [12, 13, 14, 15],
    bass: [{ step: 0, len: 6 }, { step: 7, len: 3, slide: 12 }, { step: 10, len: 6 }],
    lead: "brass", leadSteps: [0, 3, 6, 10], perc: { steps: [6, 14], f: 110, kind: "tom" },
  },
  tension: {
    bpm: 142, halfTime: true, chords: [[38, "m"], [38, "m"], [34, "M"], [37, "M"]],
    kick: [0, 7, 11], clap: [8], hat: [0, 3, 6, 8, 11, 14], rolls: [4, 5, 12, 13, 14, 15],
    bass: [{ step: 0, len: 4 }, { step: 4, len: 3, slide: -2 }, { step: 7, len: 4, slide: 3 }, { step: 11, len: 5 }],
    lead: "pluck", leadSteps: [0, 2, 3, 6, 8, 10, 11, 14], perc: { steps: [2, 6, 10, 14], f: 1800, kind: "tick" }, drone: true,
  },
  drama: {
    bpm: 76, chords: [[45, "m"], [41, "M"], [48, "M"], [40, "M"]],
    kick: [0, 10], clap: [8], hat: [4, 12], rolls: [],
    bass: [{ step: 0, len: 14 }],
    lead: "piano", leadSteps: [0, 3, 6, 8, 11, 14], drone: true,
  },
  noticia: {
    bpm: 122, chords: [[45, "m"], [41, "M"], [48, "M"], [43, "M"]],
    kick: [0, 4, 8, 12], clap: [4, 12], hat: [2, 6, 10, 14], rolls: [14, 15],
    bass: [{ step: 2, len: 2 }, { step: 6, len: 2 }, { step: 10, len: 2 }, { step: 14, len: 2 }],
    lead: "pluck", leadSteps: [0, 2, 3, 5, 8, 10, 11, 13], perc: { steps: [1, 5, 9, 13], f: 2400, kind: "tick" },
  },
  fiesta: {
    bpm: 96, swing: 0.08, chords: [[45, "m"], [41, "M"], [48, "M"], [43, "M"]],
    // dembow: boom (0,4,8,12) — chick on 3, 6, 11, 14
    kick: [0, 4, 8, 12], clap: [3, 6, 11, 14], hat: [0, 2, 4, 6, 8, 10, 12, 14], rolls: [15],
    bass: [{ step: 0, len: 3 }, { step: 3, len: 2 }, { step: 6, len: 2 }, { step: 8, len: 3 }, { step: 11, len: 2 }, { step: 14, len: 2 }],
    lead: "synth", leadSteps: [0, 3, 6, 8, 10, 12], perc: { steps: [2, 7, 10, 15], f: 320, kind: "conga" },
  },
};

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const chordNotes = (root: number, q: "m" | "M") => [root, root + (q === "m" ? 3 : 4), root + 7];

function noise(ctx: BaseAudioContext, seconds = 1): AudioBuffer {
  const b = ctx.createBuffer(1, Math.round(ctx.sampleRate * seconds), ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
  return b;
}

function shaper(ctx: BaseAudioContext, drive: number): WaveShaperNode {
  const n = 1024;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i += 1) { const x = (i / (n - 1)) * 2 - 1; curve[i] = Math.tanh(x * drive) / Math.tanh(drive); }
  const ws = ctx.createWaveShaper();
  ws.curve = curve;
  ws.oversample = "2x";
  return ws;
}

function room(ctx: BaseAudioContext, seconds: number, decay: number): ConvolverNode {
  // Mono impulse: half the convolution work, and the reel is phone audio anyway.
  const len = Math.round(ctx.sampleRate * seconds);
  const ir = ctx.createBuffer(1, len, ctx.sampleRate);
  for (let c = 0; c < 1; c += 1) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < len; i += 1) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** decay;
  }
  const node = ctx.createConvolver();
  node.buffer = ir;
  return node;
}

export interface ProduceOptions extends MusicOptions {
  /** Render only the events of [from, from+len) track seconds, with `start` = -from (internal: renderWindows). */
  window?: { from: number; len: number };
  /** Seconds (from `start`) where scenes change: risers lead into them, impacts land on them. */
  cues?: number[];
}

/** Produces `duration` seconds of `mood` into `out` from context time `start`. Returns the end time. */
export function produceTrack(ctx: BaseAudioContext, out: AudioNode, mood: MusicMood, duration: number, start = ctx.currentTime + 0.05, opts: ProduceOptions = {}): number {
  const g = GENRES[mood];
  // Window mode: only the events inside [0, win.len) of this context are created (see renderWindows).
  const win = opts.window ?? null;
  const live = (t: number) => !win || (t >= -1e-3 && t < win.len);
  /** Window edges: float error must not make a note start at -1e-15 s (the API rejects negative times). */
  const snap = (t: number) => (t < 0 && t > -1e-3 ? 0 : t);
  const intensity: Intensity = opts.intensity ?? "normal";
  const volume = Math.min(1.5, Math.max(0, opts.volume ?? 1));
  const fadeIn = Math.min(Math.max(opts.fadeIn ?? 0.3, 0.02), duration / 3);
  const fadeOut = Math.min(Math.max(opts.fadeOut ?? 1.6, 0.05), duration / 3);
  const hit = intensity === "suave" ? 0.6 : intensity === "intensa" ? 1.15 : 1;
  const end = start + duration;
  const step = 60 / g.bpm / 4;
  const bar = step * 16;
  const nz = noise(ctx, 2);

  // ── Master chain: bus -> saturation -> glue comp -> limiter -> fade -> out
  const fade = ctx.createGain();
  const level = Math.max(0.0002, 0.55 * volume);
  if (win) fade.gain.value = level;
  else {
    fade.gain.setValueAtTime(0.0001, start);
    fade.gain.exponentialRampToValueAtTime(level, start + fadeIn);
    fade.gain.setValueAtTime(level, Math.max(start + fadeIn + 0.01, end - fadeOut));
    fade.gain.exponentialRampToValueAtTime(0.0001, end);
  }
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -3; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.001; limiter.release.value = 0.08;
  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -14; glue.knee.value = 8; glue.ratio.value = 3; glue.attack.value = 0.01; glue.release.value = 0.15;
  const sat = shaper(ctx, 1.6);
  const bus = ctx.createGain();
  bus.connect(sat).connect(glue).connect(limiter).connect(fade).connect(out);

  // Drums go straight to the bus; the music (bass, lead, pads) goes through the sidechain pump.
  const drums = ctx.createGain(); drums.gain.value = hit; drums.connect(bus);
  const pump = ctx.createGain(); pump.connect(bus);
  // Intro: the music opens from a filtered sound into the full mix (the "drop").
  const introFilter = ctx.createBiquadFilter();
  introFilter.type = "lowpass";
  if (win && start < -0.01) introFilter.frequency.value = 18000;
  else {
    introFilter.frequency.setValueAtTime(g.lead === "piano" ? 4000 : 700, Math.max(0, start));
    introFilter.frequency.exponentialRampToValueAtTime(18000, Math.max(0, start) + Math.min(bar, duration / 3));
  }
  introFilter.connect(pump);
  const music = ctx.createGain(); music.connect(introFilter);
  const space = room(ctx, mood === "drama" ? 2 : 1.1, mood === "drama" ? 2.2 : 3.5);
  const wet = ctx.createGain(); wet.gain.value = mood === "drama" ? 0.35 : 0.16;
  space.connect(wet).connect(bus);

  const env = (gain: AudioParam, t: number, peak: number, a: number, d: number) => {
    gain.setValueAtTime(0.0001, t);
    gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  };
  const noiseHit = (t: number, dest: AudioNode, type: BiquadFilterType, f: number, peak: number, d: number, q = 0.7) => {
    const s = ctx.createBufferSource(); s.buffer = nz;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const v = ctx.createGain(); env(v.gain, t, peak, 0.001, d);
    s.connect(fl).connect(v).connect(dest);
    s.start(t, Math.random()); s.stop(t + d + 0.05);
  };

  // ── Instruments (one saturation stage per instrument, shared by every hit)
  const kickDrive = shaper(ctx, 2.2); kickDrive.connect(drums);
  const bassDrive = shaper(ctx, mood === "drama" ? 1.2 : 3);
  const bassTone = ctx.createBiquadFilter(); bassTone.type = "lowpass"; bassTone.frequency.value = 900;
  bassDrive.connect(bassTone).connect(music);
  const boomDrive = shaper(ctx, 2); boomDrive.connect(bus);
  const kick = (t: number) => {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(mood === "drama" ? 110 : 170, t);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.09);
    const v = ctx.createGain(); env(v.gain, t, 1, 0.002, mood === "fiesta" ? 0.32 : 0.42);
    o.connect(v).connect(kickDrive);
    o.start(t); o.stop(t + 0.5);
    noiseHit(t, drums, "highpass", 3500, 0.35, 0.012); // beater click
    // sidechain: the music ducks under every kick and breathes back
    pump.gain.setValueAtTime(0.32, t);
    pump.gain.linearRampToValueAtTime(1, t + Math.min(0.22, step * 3));
  };
  const clap = (t: number) => {
    for (const k of [0, 0.011, 0.023]) noiseHit(t + k, drums, "bandpass", 1500, 0.55, k === 0.023 ? 0.16 : 0.012, 1.2);
    const send = ctx.createGain(); send.gain.value = 0.5; send.connect(space);
    noiseHit(t + 0.023, send, "bandpass", 1800, 0.3, 0.25, 1);
    if (mood === "fiesta") { const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.value = 230; const v = ctx.createGain(); env(v.gain, t, 0.3, 0.001, 0.07); o.connect(v).connect(drums); o.start(t); o.stop(t + 0.1); }
  };
  const hat = (t: number, peak: number, open = false) => noiseHit(t, drums, "highpass", 8200, peak, open ? 0.18 : 0.035);
  const perc = (t: number) => {
    const p = g.perc!;
    if (p.kind === "tick") { noiseHit(t, drums, "bandpass", p.f, 0.18, 0.02, 6); return; }
    const o = ctx.createOscillator();
    o.type = p.kind === "rim" ? "square" : "sine";
    o.frequency.setValueAtTime(p.f * (p.kind === "tom" ? 1.6 : 1.15), t);
    o.frequency.exponentialRampToValueAtTime(p.f, t + 0.05);
    const v = ctx.createGain(); env(v.gain, t, p.kind === "tom" ? 0.55 : 0.32, 0.002, p.kind === "tom" ? 0.35 : 0.14);
    o.connect(v).connect(drums);
    if (p.kind === "tom") { const s = ctx.createGain(); s.gain.value = 0.4; v.connect(s).connect(space); }
    o.start(t); o.stop(t + 0.45);
  };
  const bass808 = (t: number, midi: number, len: number, slide?: number) => {
    const o = ctx.createOscillator(); o.type = "sine";
    o.frequency.setValueAtTime(hz(midi), t);
    if (slide) o.frequency.exponentialRampToValueAtTime(hz(midi + slide), t + Math.min(len, 0.12));
    const v = ctx.createGain();
    v.gain.setValueAtTime(0.0001, t);
    v.gain.exponentialRampToValueAtTime(0.9, t + 0.008);
    v.gain.setValueAtTime(0.75, t + len * 0.6);
    v.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(v).connect(bassDrive);
    o.start(t); o.stop(t + len + 0.05);
  };
  const voice = (t: number, midi: number, wave: OscillatorType, peak: number, a: number, d: number, cutoff: number, detunes: number[], sendAmt: number) => {
    const v = ctx.createGain(); env(v.gain, t, peak, a, d);
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 2;
    lp.frequency.setValueAtTime(cutoff * 3, t);
    lp.frequency.exponentialRampToValueAtTime(cutoff, t + a + d * 0.5);
    lp.connect(v).connect(music);
    if (sendAmt) { const s = ctx.createGain(); s.gain.value = sendAmt; v.connect(s).connect(space); }
    for (const det of detunes) {
      const o = ctx.createOscillator(); o.type = wave; o.frequency.value = hz(midi); o.detune.value = det;
      o.connect(lp); o.start(t); o.stop(t + a + d + 0.05);
    }
  };
  const lead = (t: number, notes: number[], i: number) => {
    const n = notes[i % notes.length];
    if (g.lead === "brass") for (const m of notes) voice(t, m + 12, "sawtooth", 0.1, 0.012, 0.32, 1400, [-12, 0, 12], 0.2);
    else if (g.lead === "pluck") voice(t, n + 24 + (i % 4 === 3 ? 12 : 0), "sawtooth", 0.12, 0.003, 0.16, 1800, [-6, 6], 0.25);
    else if (g.lead === "synth") voice(t, n + 24, "square", 0.08, 0.004, 0.2, 2600, [-8, 8], 0.18);
    else if (g.lead === "piano") {
      for (const [mult, peak] of [[1, 0.22], [2, 0.06], [3, 0.025]] as const) {
        const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = hz(n + 12) * mult;
        const v = ctx.createGain(); env(v.gain, t, peak, 0.004, 1.8);
        o.connect(v).connect(music);
        const s = ctx.createGain(); s.gain.value = 0.6; v.connect(s).connect(space);
        o.start(t); o.stop(t + 1.9);
      }
    }
  };
  const pad = (t: number, notes: number[], len: number) => {
    for (const m of notes) voice(t, m + 12, "sawtooth", mood === "drama" ? 0.05 : 0.03, len * 0.3, len * 0.75, 900, [-9, 9], 0.6);
  };
  const drone = (t: number, root: number, len: number) => voice(t, root - 12, "sawtooth", 0.06, len * 0.4, len * 0.7, 220, [-4, 4], 0.3);

  // ── Ear candy: risers and impacts, also used on scene cuts
  const riser = (tEnd: number, len: number) => {
    const t = Math.max(win ? 0 : start, tEnd - len);
    const s = ctx.createBufferSource(); s.buffer = nz; s.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 2.5;
    bp.frequency.setValueAtTime(400, t); bp.frequency.exponentialRampToValueAtTime(9000, tEnd);
    const v = ctx.createGain(); v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(0.22 * hit, tEnd - 0.02); v.gain.linearRampToValueAtTime(0.0001, tEnd + 0.03);
    s.connect(bp).connect(v).connect(bus);
    s.start(t); s.stop(tEnd + 0.05);
  };
  const impact = (t: number, big: boolean) => {
    const o = ctx.createOscillator(); o.type = "sine";
    o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.4);
    const v = ctx.createGain(); env(v.gain, t, (big ? 0.9 : 0.5) * hit, 0.003, big ? 1.6 : 0.7);
    o.connect(v).connect(boomDrive);
    o.start(t); o.stop(t + 1.8);
    const send = ctx.createGain(); send.gain.value = 0.8; send.connect(space);
    noiseHit(t, send, "lowpass", 2500, big ? 0.5 : 0.25, big ? 1.2 : 0.5);
    noiseHit(t, drums, "highpass", 5000, big ? 0.25 : 0.12, big ? 0.9 : 0.35); // crash
  };

  if (live(start + 0.01)) impact(start + 0.01, intensity !== "suave");
  const cues = (opts.cues ?? []).map((c) => snap(start + c)).filter((c) => c > start + 0.5 && c < end - 0.5);
  for (const c of cues) { if (live(c)) { riser(c, Math.min(1.4, bar / 2)); impact(c, false); } }

  // ── Sequencer
  const halfBarsIntro = g.lead === "piano" ? 0 : 1; // drums enter after one bar (the drop)
  for (let barIdx = 0; start + barIdx * bar < end - 0.05; barIdx += 1) {
    const t0 = snap(start + barIdx * bar); // computed, not accumulated: no drift across windows
    const [root, q] = g.chords[barIdx % g.chords.length];
    const notes = chordNotes(root + 12, q);
    const intro = barIdx < halfBarsIntro;
    const rollBar = barIdx % 4 === 3;
    if (live(t0) && (g.lead !== "piano" || barIdx % 2 === 0)) pad(t0, notes, g.lead === "piano" ? bar * 2 : bar);
    if (g.drone && barIdx % 2 === 0 && live(t0)) drone(t0, root, bar * 2);
    for (let s = 0; s < 16; s += 1) {
      const t = snap(t0 + s * step + (g.swing && s % 2 ? step * g.swing : 0));
      if (t >= end - 0.05) break;
      if (!intro) {
        if (g.kick.includes(s) && live(t)) kick(t);
        if (g.clap.includes(s) && live(t)) clap(t);
        if (intensity !== "suave" && live(t)) {
          if (rollBar && g.rolls.includes(s)) {
            const n = s % 2 ? 3 : 4;
            for (let k = 0; k < n; k += 1) hat(t + (k * step) / n, 0.08 + 0.05 * (k / n));
          } else if (g.hat.includes(s) || (intensity === "intensa" && s % 2 === 1)) hat(t, s % 4 === 0 ? 0.13 : 0.08, mood === "noticia" && s === 14);
          if (g.perc?.steps.includes(s)) perc(t);
        }
      }
      const b = g.bass.find((x) => x.step === s);
      if (b && live(t) && !(intro && g.lead !== "piano")) bass808(t, root - 12, b.len * step * (g.halfTime ? 1 : 0.9), b.slide);
      const li = g.leadSteps.indexOf(s);
      if (li >= 0 && live(t) && (!intro || g.lead === "piano")) lead(t, notes, li + barIdx);
    }
    if (rollBar && !intro && intensity !== "suave" && live(t0 + bar - 0.01)) riser(t0 + bar, bar / 2);
  }
  return end;
}

// ── Sound design for scene changes (used by the reel mixer) ─────────────────

/** A fast whoosh for a cut at time t. */
export function whoosh(ctx: BaseAudioContext, out: AudioNode, t: number, level = 0.35): void {
  const nz = noise(ctx, 0.6);
  const s = ctx.createBufferSource(); s.buffer = nz;
  const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 1.4;
  bp.frequency.setValueAtTime(600, t - 0.28); bp.frequency.exponentialRampToValueAtTime(6000, t); bp.frequency.exponentialRampToValueAtTime(900, t + 0.18);
  const v = ctx.createGain();
  v.gain.setValueAtTime(0.0001, t - 0.28); v.gain.exponentialRampToValueAtTime(level, t); v.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  s.connect(bp).connect(v).connect(out);
  s.start(Math.max(0, t - 0.28)); s.stop(t + 0.3);
}

/** A short "data" blip when numbers land (count-up end, bar reveal). */
export function blip(ctx: BaseAudioContext, out: AudioNode, t: number, pitch = 880, level = 0.12): void {
  const o = ctx.createOscillator(); o.type = "triangle";
  o.frequency.setValueAtTime(pitch, t); o.frequency.exponentialRampToValueAtTime(pitch * 1.5, t + 0.06);
  const v = ctx.createGain();
  v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(level, t + 0.004); v.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  o.connect(v).connect(out);
  o.start(t); o.stop(t + 0.15);
}

// ── Fast offline rendering: windows in parallel, overlap-added ──────────────

/** Seconds of one bar for a mood (windows are cut on bar lines). */
export function barSeconds(mood: MusicMood): number {
  return (60 / GENRES[mood].bpm) * 4;
}

/**
 * Renders a whole track offline, fast. Web Audio keeps every finished note's
 * nodes in the graph, so one long render costs notes × duration (slower than
 * real time). Here the track is cut on bar lines into short windows rendered
 * in parallel, each with a tail long enough for its last notes and reverb,
 * and overlap-added; fades are applied once on the result.
 */
export async function renderTrackFast(mood: MusicMood, duration: number, opts: ProduceOptions = {}, sampleRate = 44100): Promise<AudioBuffer> {
  const bar = barSeconds(mood);
  const winLen = bar * Math.max(1, Math.round(6 / bar));
  const tail = mood === "drama" ? bar * 2 + 2.5 : bar + 2;
  const windows: number[] = [];
  for (let from = 0; from < duration; from += winLen) windows.push(from);
  const parts = await Promise.all(windows.map((from) => {
    const len = Math.min(winLen, duration - from);
    const ctx = new OfflineAudioContext(2, Math.ceil((len + tail) * sampleRate), sampleRate);
    produceTrack(ctx, ctx.destination, mood, duration, -from, { ...opts, window: { from, len } });
    return ctx.startRendering();
  }));
  const total = Math.ceil(duration * sampleRate);
  const out = new AudioBuffer({ numberOfChannels: 2, length: total, sampleRate });
  for (let c = 0; c < 2; c += 1) {
    const dst = out.getChannelData(c);
    parts.forEach((part, i) => {
      const src = part.getChannelData(c);
      const at = Math.round(windows[i] * sampleRate);
      const n = Math.min(src.length, total - at);
      for (let k = 0; k < n; k += 1) dst[at + k] += src[k];
    });
    // master fades + a hard safety ceiling
    const fadeIn = Math.max(0.02, Math.min(opts.fadeIn ?? 0.3, duration / 3)) * sampleRate;
    const fadeOut = Math.max(0.05, Math.min(opts.fadeOut ?? 1.6, duration / 3)) * sampleRate;
    for (let k = 0; k < total; k += 1) {
      let g = 1;
      if (k < fadeIn) g = k / fadeIn;
      if (total - k < fadeOut) g = Math.min(g, (total - k) / fadeOut);
      const v = dst[k] * g;
      dst[k] = v > 0.98 ? 0.98 : v < -0.98 ? -0.98 : v;
    }
  }
  return out;
}
