// Original background music for reels, composed in the browser with the Web
// Audio API: drums, bass, pads and arps are synthesised note by note from a
// mood (épica, tensión, drama, noticia, fiesta). Nothing is sampled or
// downloaded, so there is no third-party copyright: every track is ours.
//
// The same scheduler feeds the speakers (preview) and the reel recorder
// (a MediaStream destination mixed into the video).

export type MusicMood = "epica" | "tension" | "drama" | "noticia" | "fiesta";

export const MOODS: Record<MusicMood, { label: string; hint: string }> = {
  epica: { label: "Épica", hint: "Victorias, títulos, récords" },
  tension: { label: "Tensión", hint: "Clásicos, finales, VAR, polémica" },
  drama: { label: "Drama", hint: "Lesiones, derrotas, despedidas" },
  noticia: { label: "Noticia", hint: "Fichajes, datos, ruedas de prensa" },
  fiesta: { label: "Fiesta", hint: "Hinchas, celebración, carnaval" },
};

function fold(text: string): string {
  return text.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Picks the mood from the story's own words. */
export function moodFor(text: string): MusicMood {
  const t = fold(text);
  if (/\b(lesion|lesionad|baja|fallec|muere|murio|luto|derrota|pierde|perdio|cae |cayo|eliminad|descend|crisis|despid|renuncia|adios|retiro|tragedia)/.test(t)) return "drama";
  if (/\b(hincha|aficion|fiesta|celebra|carnaval|barra|caravana|festej)/.test(t)) return "fiesta";
  if (/\b(campeon|titulo|copa|trofeo|record|historic|clasific|gana|gano|golea|vence|vencio|remont|triunfo|estrella|invicto|lider)/.test(t)) return "epica";
  if (/\b(var|polemic|arbitr|penal|clasico|final|previa|vs\.?|decisiv|sancion|denuncia|duelo|derbi)/.test(t)) return "tension";
  return "noticia";
}

type Chord = [number, "M" | "m"];
interface Style {
  bpm: number;
  progression: Chord[];
  kick: number[];      // 16th steps (0–15) with a kick
  snare: number[];
  hat: number[];
  bass: number[];      // 16th steps where the bass plays the root
  arp: number[];       // 16th steps where the arp plays the next chord tone
  shaker?: boolean;
  conga?: number[];
  padLevel: number;
  arpWave: OscillatorType;
  arpDecay: number;
  impact: boolean;     // low boom on the first beat
}

const STYLES: Record<MusicMood, Style> = {
  epica: {
    bpm: 118, progression: [[57, "m"], [53, "M"], [48, "M"], [55, "M"]],
    kick: [0, 7, 8, 14], snare: [4, 12], hat: [2, 6, 10, 14], bass: [0, 3, 6, 8, 11, 14], arp: [0, 2, 4, 6, 8, 10, 12, 14],
    padLevel: 0.11, arpWave: "sawtooth", arpDecay: 0.22, impact: true,
  },
  tension: {
    bpm: 100, progression: [[50, "m"], [50, "m"], [46, "M"], [45, "M"]],
    kick: [0, 10], snare: [12], hat: [0, 2, 4, 6, 8, 10, 12, 14, 15], bass: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], arp: [0, 3, 6, 9, 12],
    padLevel: 0.1, arpWave: "square", arpDecay: 0.12, impact: true,
  },
  drama: {
    bpm: 72, progression: [[57, "m"], [53, "M"], [48, "M"], [52, "M"]],
    kick: [0], snare: [], hat: [], bass: [0, 8], arp: [0, 4, 8, 12],
    padLevel: 0.13, arpWave: "triangle", arpDecay: 0.9, impact: false,
  },
  noticia: {
    bpm: 112, progression: [[57, "m"], [53, "M"], [48, "M"], [55, "M"]],
    kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14], bass: [2, 6, 10, 14], arp: [0, 3, 6, 8, 11, 14],
    padLevel: 0.07, arpWave: "triangle", arpDecay: 0.25, impact: false,
  },
  fiesta: {
    bpm: 124, progression: [[48, "M"], [53, "M"], [55, "M"], [53, "M"]],
    kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14], bass: [0, 6, 8, 14], arp: [0, 3, 6, 10, 12],
    shaker: true, conga: [3, 6, 7, 11, 14, 15],
    padLevel: 0.06, arpWave: "square", arpDecay: 0.14, impact: false,
  },
};

const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const triad = ([root, q]: Chord) => [root, root + (q === "m" ? 3 : 4), root + 7];

function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function reverb(ctx: BaseAudioContext, seconds = 2.4): ConvolverNode {
  const length = Math.round(ctx.sampleRate * seconds);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let c = 0; c < 2; c += 1) {
    const data = impulse.getChannelData(c);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  }
  const node = ctx.createConvolver();
  node.buffer = impulse;
  return node;
}

/**
 * Schedules `duration` seconds of music for `mood` into `out`, starting at
 * `start` (context time). Returns the time the music ends.
 */
export function scheduleMusic(ctx: BaseAudioContext, out: AudioNode, mood: MusicMood, duration: number, start = ctx.currentTime + 0.05): number {
  const style = STYLES[mood];
  const step = 60 / style.bpm / 4; // one 16th
  const bar = step * 16;
  const end = start + duration;
  const noise = noiseBuffer(ctx);

  // master: fade in/out -> glue compressor -> out
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, start);
  master.gain.exponentialRampToValueAtTime(0.6, start + 0.8);
  master.gain.setValueAtTime(0.6, Math.max(start + 0.9, end - 1.6));
  master.gain.exponentialRampToValueAtTime(0.0001, end);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.knee.value = 6;
  comp.ratio.value = 4;
  comp.attack.value = 0.005;
  comp.release.value = 0.2;
  master.connect(comp).connect(out);
  const space = reverb(ctx);
  const wet = ctx.createGain();
  wet.gain.value = 0.28;
  space.connect(wet).connect(master);

  const env = (g: GainNode, t: number, peak: number, attack: number, decay: number) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  };
  const noiseHit = (t: number, type: BiquadFilterType, f: number, peak: number, decay: number, send = 0) => {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = f;
    const g = ctx.createGain();
    env(g, t, peak, 0.002, decay);
    src.connect(filter).connect(g).connect(master);
    if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s).connect(space); }
    src.start(t);
    src.stop(t + decay + 0.05);
  };
  const tone = (t: number, wave: OscillatorType, f: number, peak: number, attack: number, decay: number, cutoff?: number, send = 0, detune = 0) => {
    const osc = ctx.createOscillator();
    osc.type = wave;
    osc.frequency.value = f;
    osc.detune.value = detune;
    const g = ctx.createGain();
    env(g, t, peak, attack, decay);
    let node: AudioNode = osc;
    if (cutoff) {
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(cutoff * 2.5, t);
      filter.frequency.exponentialRampToValueAtTime(cutoff, t + attack + decay * 0.6);
      filter.Q.value = 3;
      node = node.connect(filter);
    }
    node.connect(g).connect(master);
    if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s).connect(space); }
    osc.start(t);
    osc.stop(t + attack + decay + 0.05);
  };
  const kick = (t: number, peak = 0.95) => {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    const g = ctx.createGain();
    env(g, t, peak, 0.003, 0.38);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + 0.45);
  };

  if (style.impact) {
    tone(start, "sine", 46, 0.7, 0.01, 2.4, undefined, 0.4);
    noiseHit(start, "lowpass", 900, 0.35, 1.6, 0.6);
  }

  let barIndex = 0;
  for (let t0 = start; t0 < end - 0.05; t0 += bar, barIndex += 1) {
    const chord = style.progression[barIndex % style.progression.length];
    const notes = triad(chord);
    const intro = barIndex === 0 && style.impact; // drums enter on bar 2 after the boom
    const last = t0 + bar >= end - 0.05;

    // pad: two detuned saws per note, long attack, through the reverb
    for (const n of notes) {
      for (const d of [-7, 7]) tone(t0, "sawtooth", freq(n), style.padLevel / 2, bar * 0.35, bar * 0.9, 1400, 0.7, d);
    }
    for (let s = 0; s < 16; s += 1) {
      const t = t0 + s * step;
      if (t >= end - 0.05) break;
      const swing = style.shaker && s % 2 === 1 ? step * 0.12 : 0;
      if (!intro && style.kick.includes(s)) kick(t);
      if (!intro && style.snare.includes(s)) {
        noiseHit(t, "highpass", 1400, mood === "fiesta" ? 0.32 : 0.45, 0.18, 0.35);
        tone(t, "triangle", 190, 0.25, 0.002, 0.09);
      }
      if (!intro && style.hat.includes(s)) noiseHit(t + swing, "highpass", 7500, s % 4 === 2 ? 0.14 : 0.08, s === 15 ? 0.2 : 0.045);
      if (style.shaker && !intro) noiseHit(t + swing, "bandpass", 5200, s % 2 ? 0.07 : 0.04, 0.06);
      if (style.conga?.includes(s) && !intro) tone(t + swing, "sine", s % 3 ? 220 : 165, 0.35, 0.002, 0.16);
      if (style.bass.includes(s)) {
        const octave = mood === "tension" && s % 4 === 2 ? 12 : 0;
        tone(t, "sawtooth", freq(chord[0] - 24 + octave), mood === "tension" ? 0.22 : 0.32, 0.005, Math.min(step * (mood === "drama" ? 7 : 1.6), 1.2), 320);
      }
      if (style.arp.includes(s) && !(mood === "drama" && barIndex === 0 && s > 8)) {
        const idx = style.arp.indexOf(s);
        const note = notes[idx % 3] + 12 + (idx >= 3 && mood !== "drama" ? 12 : 0);
        tone(t, style.arpWave, freq(note), mood === "drama" ? 0.13 : 0.075, 0.004, style.arpDecay, 2600, 0.45);
      }
    }
    if (last && style.impact) tone(t0, "sine", 46, 0.6, 0.01, 1.8, undefined, 0.4);
  }
  return end;
}

/** Uploaded track (the editor's own licensed music): looped, faded, into `out`. */
export function scheduleTrack(ctx: BaseAudioContext, out: AudioNode, buffer: AudioBuffer, duration: number, start = ctx.currentTime + 0.05): number {
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = buffer.duration < duration;
  const g = ctx.createGain();
  const end = start + duration;
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(0.9, start + 0.6);
  g.gain.setValueAtTime(0.9, Math.max(start + 0.7, end - 1.6));
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  src.connect(g).connect(out);
  src.start(start);
  src.stop(end + 0.05);
  return end;
}

export type ReelAudio = { mood: MusicMood } | { buffer: AudioBuffer } | null;

export function scheduleAudio(ctx: BaseAudioContext, out: AudioNode, audio: ReelAudio, duration: number, start?: number): void {
  if (!audio) return;
  if ("mood" in audio) scheduleMusic(ctx, out, audio.mood, duration, start);
  else scheduleTrack(ctx, out, audio.buffer, duration, start);
}

export async function decodeTrack(file: File): Promise<AudioBuffer> {
  const ctx = new AudioContext();
  try {
    return await ctx.decodeAudioData(await file.arrayBuffer());
  } finally {
    void ctx.close();
  }
}

/** Plays a few seconds on the speakers; returns a stop function. */
export function previewAudio(audio: ReelAudio, seconds = 12): () => void {
  if (!audio) return () => {};
  const ctx = new AudioContext();
  void ctx.resume();
  scheduleAudio(ctx, ctx.destination, audio, seconds);
  const timer = setTimeout(() => void ctx.close(), (seconds + 0.5) * 1000);
  return () => { clearTimeout(timer); void ctx.close(); };
}
