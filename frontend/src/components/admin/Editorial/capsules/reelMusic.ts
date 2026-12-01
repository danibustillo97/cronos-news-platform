// Original background music for reels, composed in the browser with the Web
// Audio API: drums, bass, pads and arps are synthesised note by note from a
// mood (épica, tensión, drama, noticia, fiesta). Nothing is sampled or
// downloaded, so there is no third-party copyright: every track is ours.
//
// The same scheduler feeds the speakers (preview) and the reel recorder
// (a MediaStream destination mixed into the video).

import { produceTrack } from "./reelBeats";

export type MusicMood = "epica" | "tension" | "drama" | "noticia" | "fiesta";

export const MOODS: Record<MusicMood, { label: string; hint: string }> = {
  epica: { label: "Épica · trap", hint: "Victorias, títulos, récords" },
  tension: { label: "Tensión · drill", hint: "Clásicos, finales, VAR, polémica" },
  drama: { label: "Drama · cine", hint: "Lesiones, derrotas, despedidas" },
  noticia: { label: "Noticia · pulso", hint: "Fichajes, datos, ruedas de prensa" },
  fiesta: { label: "Fiesta · dembow", hint: "Hinchas, celebración, carnaval" },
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

export type Intensity = "suave" | "normal" | "intensa";
export const INTENSITIES: Record<Intensity, string> = { suave: "Suave", normal: "Normal", intensa: "Intensa" };

/** volume: 0–1.5 (1 = default mix). fadeIn / fadeOut in seconds. */
export interface MusicOptions { volume?: number; intensity?: Intensity; fadeIn?: number; fadeOut?: number }

function levels(opts: MusicOptions, duration: number) {
  const volume = Math.min(1.5, Math.max(0, opts.volume ?? 1));
  const fadeIn = Math.min(Math.max(opts.fadeIn ?? 0.8, 0.05), duration / 3);
  const fadeOut = Math.min(Math.max(opts.fadeOut ?? 1.6, 0.05), duration / 3);
  return { volume, fadeIn, fadeOut };
}

/**
 * Schedules `duration` seconds of music for `mood` into `out`, starting at
 * `start` (context time). Returns the time the music ends. Produced by
 * reelBeats.ts (genre per mood, sidechain, risers/impacts on `cues`).
 */
export function scheduleMusic(ctx: BaseAudioContext, out: AudioNode, mood: MusicMood, duration: number, start = ctx.currentTime + 0.05, opts: MusicOptions & { cues?: number[] } = {}): number {
  return produceTrack(ctx, out, mood, duration, start, opts);
}

/** Uploaded track (the editor's own licensed music): looped, faded, into `out`. */
export function scheduleTrack(ctx: BaseAudioContext, out: AudioNode, buffer: AudioBuffer, duration: number, start = ctx.currentTime + 0.05, opts: MusicOptions = {}): number {
  const { volume, fadeIn, fadeOut } = levels(opts, duration);
  const level = Math.max(0.0002, 0.9 * volume);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = buffer.duration < duration;
  const g = ctx.createGain();
  const end = start + duration;
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(level, start + fadeIn);
  g.gain.setValueAtTime(level, Math.max(start + fadeIn + 0.01, end - fadeOut));
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  src.connect(g).connect(out);
  src.start(start);
  src.stop(end + 0.05);
  return end;
}

export type ReelAudio = { mood: MusicMood } | { buffer: AudioBuffer } | null;

export function scheduleAudio(ctx: BaseAudioContext, out: AudioNode, audio: ReelAudio, duration: number, start?: number, opts: MusicOptions & { cues?: number[] } = {}): void {
  if (!audio) return;
  if ("mood" in audio) scheduleMusic(ctx, out, audio.mood, duration, start, opts);
  else scheduleTrack(ctx, out, audio.buffer, duration, start, opts);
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
export function previewAudio(audio: ReelAudio, seconds = 12, opts: MusicOptions = {}): () => void {
  if (!audio) return () => {};
  const ctx = new AudioContext();
  void ctx.resume();
  scheduleAudio(ctx, ctx.destination, audio, seconds, undefined, opts);
  const timer = setTimeout(() => void ctx.close(), (seconds + 0.5) * 1000);
  return () => { clearTimeout(timer); void ctx.close(); };
}
